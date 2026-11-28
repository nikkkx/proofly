export type ModelRole = "generator" | "verifier";

export type UnoRouterErrorKind =
  | "MISSING_KEY"
  | "AUTHENTICATION"
  | "MODEL_ACCESS_DENIED"
  | "RATE_LIMIT"
  | "TIMEOUT"
  | "PROVIDER_ERROR"
  | "INVALID_REQUEST";

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface AttemptTelemetry {
  model: string;
  attemptIndex: number;
  status: number | "TIMEOUT" | "NETWORK_ERROR" | "PARSE_ERROR";
  latencyMs: number;
  errorKind?: UnoRouterErrorKind;
  retryAfterMs?: number;
}

export interface UnoRouterClientConfig {
  apiKey?: string;
  baseUrl?: string;
  timeoutMs?: number;
  maxRetryAfterWaitMs?: number;
  fetchImpl?: typeof fetch;
  sleepImpl?: (ms: number) => Promise<void>;
}

export interface ChatCompletionOptions {
  role: ModelRole;
  primaryModel?: string;
  fallbackPool?: string[];
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
  responseFormatJson?: boolean;
  timeoutMs?: number;
}

export interface ChatCompletionResult {
  content: string;
  modelUsed: string;
  fallbackUsed: boolean;
  totalLatencyMs: number;
  attempts: AttemptTelemetry[];
  usage?: {
    promptTokens?: number;
    completionTokens?: number;
    totalTokens?: number;
  };
}
