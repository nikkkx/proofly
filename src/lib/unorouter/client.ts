import { classifyHttpStatus, sanitizeErrorMessage, UnoRouterError } from "./errors.ts";
import { resolveRolePool, resolveUnoRouterBaseUrl } from "./models.ts";
import type {
  AttemptTelemetry,
  ChatCompletionOptions,
  ChatCompletionResult,
  UnoRouterClientConfig,
} from "./types.ts";

const DEFAULT_TIMEOUT_MS = 25_000;
const DEFAULT_MAX_RETRY_AFTER_WAIT_MS = 4_000;

export function parseRetryAfterMs(headerValue: string | null): number | undefined {
  if (!headerValue) return undefined;
  const trimmed = headerValue.trim();
  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    const seconds = Number(trimmed);
    return Number.isFinite(seconds) && seconds >= 0 ? Math.round(seconds * 1000) : undefined;
  }
  const dateMs = Date.parse(trimmed);
  if (!Number.isNaN(dateMs)) {
    return Math.max(0, dateMs - Date.now());
  }
  return undefined;
}

function extractJsonObject(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
    return trimmed;
  }
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) {
    return fenced[1].trim();
  }
  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

export class UnoRouterClient {
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly maxRetryAfterWaitMs: number;
  private readonly fetchImpl: typeof fetch;
  private readonly sleepImpl: (ms: number) => Promise<void>;

  constructor(config: UnoRouterClientConfig = {}) {
    if (typeof window !== "undefined") {
      throw new Error("UnoRouterClient must only be instantiated on the server.");
    }

    const resolvedKey =
      config.apiKey?.trim() ||
      process.env.UNOROUTER_DEMO_API_KEY?.trim() ||
      process.env.UNOROUTER_API_KEY?.trim() ||
      "";

    this.apiKey = resolvedKey;
    this.baseUrl = resolveUnoRouterBaseUrl(config.baseUrl);
    this.timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.maxRetryAfterWaitMs =
      config.maxRetryAfterWaitMs ?? DEFAULT_MAX_RETRY_AFTER_WAIT_MS;
    this.fetchImpl = config.fetchImpl ?? fetch;
    this.sleepImpl =
      config.sleepImpl ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  }

  public hasApiKey(): boolean {
    return this.apiKey.length > 0;
  }

  public async chatCompletion(
    options: ChatCompletionOptions
  ): Promise<ChatCompletionResult> {
    if (!this.apiKey) {
      throw new UnoRouterError({
        kind: "MISSING_KEY",
        message:
          "No UnoRouter API key configured. Provide X-UnoRouter-Key or set UNOROUTER_DEMO_API_KEY in .env.local.",
      });
    }

    const pool = resolveRolePool(
      options.role,
      options.primaryModel,
      options.fallbackPool
    );
    const timeoutMs = options.timeoutMs ?? this.timeoutMs;
    const attempts: AttemptTelemetry[] = [];
    const pipelineStart = Date.now();
    let lastError: UnoRouterError | undefined;

    for (let idx = 0; idx < pool.length; idx++) {
      const model = pool[idx];
      let waitedRetryAfter = false;

      // Allow at most 1 short Retry-After wait on the same model before rotating
      while (true) {
        const attemptStart = Date.now();
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);

        try {
          const body: Record<string, unknown> = {
            model,
            messages: options.messages,
            temperature: options.temperature ?? 0.1,
            max_tokens: options.maxTokens ?? 1800,
          };

          if (options.responseFormatJson) {
            body.response_format = { type: "json_object" };
          }

          const response = await this.fetchImpl(`${this.baseUrl}/chat/completions`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${this.apiKey}`,
            },
            body: JSON.stringify(body),
            signal: controller.signal,
          });

          const latencyMs = Date.now() - attemptStart;

          if (!response.ok) {
            const errorKind = classifyHttpStatus(response.status);
            const retryAfterMs = parseRetryAfterMs(response.headers.get("retry-after"));
            const errBody = await response.text().catch(() => "");

            attempts.push({
              model,
              attemptIndex: attempts.length + 1,
              status: response.status,
              latencyMs,
              errorKind,
              retryAfterMs,
            });

            lastError = new UnoRouterError({
              kind: errorKind,
              statusCode: response.status,
              retryAfterMs,
              model,
              attempts,
              message: `UnoRouter HTTP ${response.status} on ${model}: ${sanitizeErrorMessage(errBody || response.statusText)}`,
            });

            // Auth & client payload errors should not burn through fallback models
            if (errorKind === "AUTHENTICATION" || errorKind === "INVALID_REQUEST") {
              throw lastError;
            }

            // Respect short Retry-After once on the same model, otherwise rotate
            if (
              errorKind === "RATE_LIMIT" &&
              !waitedRetryAfter &&
              retryAfterMs !== undefined &&
              retryAfterMs > 0 &&
              retryAfterMs <= this.maxRetryAfterWaitMs
            ) {
              waitedRetryAfter = true;
              await this.sleepImpl(retryAfterMs);
              continue;
            }

            break; // Rotate to next model in pool
          }

          const payload = (await response.json()) as {
            choices?: Array<{ message?: { content?: string | null } }>;
            usage?: {
              prompt_tokens?: number;
              completion_tokens?: number;
              total_tokens?: number;
            };
          };

          const content = payload.choices?.[0]?.message?.content;
          if (typeof content !== "string" || content.trim().length === 0) {
            attempts.push({
              model,
              attemptIndex: attempts.length + 1,
              status: "PARSE_ERROR",
              latencyMs,
              errorKind: "PROVIDER_ERROR",
            });
            lastError = new UnoRouterError({
              kind: "PROVIDER_ERROR",
              model,
              attempts,
              message: `UnoRouter returned empty completion content for model ${model}.`,
            });
            break;
          }

          attempts.push({
            model,
            attemptIndex: attempts.length + 1,
            status: response.status,
            latencyMs,
          });

          return {
            content,
            modelUsed: model,
            fallbackUsed: idx > 0,
            totalLatencyMs: Date.now() - pipelineStart,
            attempts,
            usage: payload.usage
              ? {
                  promptTokens: payload.usage.prompt_tokens,
                  completionTokens: payload.usage.completion_tokens,
                  totalTokens: payload.usage.total_tokens,
                }
              : undefined,
          };
        } catch (err) {
          if (err instanceof UnoRouterError) {
            throw err;
          }

          const latencyMs = Date.now() - attemptStart;
          const isAbort =
            err instanceof Error &&
            (err.name === "AbortError" || err.name === "TimeoutError");

          const errorKind = isAbort ? "TIMEOUT" : "PROVIDER_ERROR";
          attempts.push({
            model,
            attemptIndex: attempts.length + 1,
            status: isAbort ? "TIMEOUT" : "NETWORK_ERROR",
            latencyMs,
            errorKind,
          });

          lastError = new UnoRouterError({
            kind: errorKind,
            model,
            attempts,
            message: isAbort
              ? `UnoRouter request timed out after ${timeoutMs}ms on ${model}.`
              : `Network error calling UnoRouter on ${model}: ${err instanceof Error ? err.message : "Unknown error"}`,
          });

          break; // Rotate to next model in pool
        } finally {
          clearTimeout(timer);
        }
      }
    }

    throw (
      lastError ??
      new UnoRouterError({
        kind: "PROVIDER_ERROR",
        attempts,
        message: "All models in the UnoRouter fallback pool failed.",
      })
    );
  }

  public async completeJson<T>(
    options: ChatCompletionOptions & {
      validate?: (data: unknown) => data is T;
    }
  ): Promise<{ data: T; result: ChatCompletionResult }> {
    const result = await this.chatCompletion({
      ...options,
      responseFormatJson: true,
    });

    const jsonText = extractJsonObject(result.content);
    let parsed: unknown;
    try {
      parsed = JSON.parse(jsonText);
    } catch {
      throw new UnoRouterError({
        kind: "PROVIDER_ERROR",
        model: result.modelUsed,
        attempts: result.attempts,
        message: `Model ${result.modelUsed} returned invalid JSON.`,
      });
    }

    if (options.validate && !options.validate(parsed)) {
      throw new UnoRouterError({
        kind: "PROVIDER_ERROR",
        model: result.modelUsed,
        attempts: result.attempts,
        message: `Model ${result.modelUsed} JSON failed schema validation.`,
      });
    }

    return { data: parsed as T, result };
  }
}
