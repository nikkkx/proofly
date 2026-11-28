import type { AttemptTelemetry, UnoRouterErrorKind } from "./types.ts";

/**
 * Redacts potential Bearer tokens or API key patterns from upstream error strings
 * so secrets are never surfaced in logs, telemetry, or HTTP responses.
 */
export function sanitizeErrorMessage(raw: string): string {
  return raw
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [REDACTED]")
    .replace(/\bsk-[A-Za-z0-9_-]{8,}\b/g, "sk-[REDACTED]")
    .slice(0, 400);
}

export class UnoRouterError extends Error {
  public readonly kind: UnoRouterErrorKind;
  public readonly statusCode?: number;
  public readonly retryAfterMs?: number;
  public readonly model?: string;
  public readonly attempts: AttemptTelemetry[];

  constructor(params: {
    kind: UnoRouterErrorKind;
    message: string;
    statusCode?: number;
    retryAfterMs?: number;
    model?: string;
    attempts?: AttemptTelemetry[];
  }) {
    super(sanitizeErrorMessage(params.message));
    this.name = "UnoRouterError";
    this.kind = params.kind;
    this.statusCode = params.statusCode;
    this.retryAfterMs = params.retryAfterMs;
    this.model = params.model;
    this.attempts = params.attempts ?? [];
  }
}

export function classifyHttpStatus(status: number): UnoRouterErrorKind {
  if (status === 401) return "AUTHENTICATION";
  if (status === 403) return "MODEL_ACCESS_DENIED";
  if (status === 429) return "RATE_LIMIT";
  if (status === 408 || status === 504) return "TIMEOUT";
  if (status >= 500) return "PROVIDER_ERROR";
  return "INVALID_REQUEST";
}
