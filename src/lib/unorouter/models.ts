import type { ModelRole } from "./types.ts";

export const DEFAULT_UNOROUTER_BASE_URL = "https://api.unorouter.com/v1";

/**
 * Approved heterogeneous model pools verified against UnoRouter /api/pricing
 * (supportsResponseFormat: true, structured_outputs: true).
 * Live availability is never assumed until verified at runtime.
 */
export const GENERATOR_MODEL_POOL: readonly string[] = [
  "mistral-small-3.2:free",
  "qwen3.8-flash:free",
  "qwen3.8-27b:free",
];

export const VERIFIER_MODEL_POOL: readonly string[] = [
  "claude-haiku-4.5:free",
  "solar-mini-4:free",
  "gemma-4-26b:free",
];

export function resolveUnoRouterBaseUrl(override?: string): string {
  const raw =
    override?.trim() ||
    process.env.UNOROUTER_BASE_URL?.trim() ||
    DEFAULT_UNOROUTER_BASE_URL;
  return raw.replace(/\/+$/, "");
}

export function resolveRolePool(
  role: ModelRole,
  primaryOverride?: string,
  customPool?: string[]
): string[] {
  const envPrimary =
    role === "generator"
      ? process.env.UNOROUTER_GENERATOR_MODEL?.trim()
      : process.env.UNOROUTER_VERIFIER_MODEL?.trim();

  const basePool =
    customPool && customPool.length > 0
      ? customPool
      : role === "generator"
        ? [...GENERATOR_MODEL_POOL]
        : [...VERIFIER_MODEL_POOL];

  const primary = primaryOverride?.trim() || envPrimary;
  if (!primary) return basePool;

  return [primary, ...basePool.filter((m) => m !== primary)];
}
