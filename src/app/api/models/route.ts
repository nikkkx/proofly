import { NextResponse } from "next/server";
import {
  GENERATOR_MODEL_POOL,
  VERIFIER_MODEL_POOL,
} from "@/lib/unorouter/models";

interface CachedCatalog {
  cachedAt: string;
  expiresAtMs: number;
  models: Array<{
    id: string;
    is_free: boolean;
    context_window: number | null;
    supports_structured_outputs: boolean;
  }>;
}

const CACHE_TTL_MS = 15 * 60 * 1000;
let catalogCache: CachedCatalog | null = null;

export async function GET() {
  const now = Date.now();

  if (!catalogCache || now > catalogCache.expiresAtMs) {
    try {
      const res = await fetch("https://api.unorouter.com/api/pricing", {
        signal: AbortSignal.timeout(6_000),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          data?: Array<{
            model_name?: string;
            metadata?: string;
            model_price?: number;
            model_ratio?: number;
          }>;
        };
        const parsedModels = (json.data ?? [])
          .filter((m) => typeof m.model_name === "string")
          .map((m) => {
            let meta: Record<string, unknown> = {};
            try {
              meta = m.metadata ? (JSON.parse(m.metadata) as Record<string, unknown>) : {};
            } catch {
              meta = {};
            }
            const id = m.model_name as string;
            const outputModalities = Array.isArray(meta.outputModalities)
              ? meta.outputModalities
              : [];
            return {
              id,
              is_free: id.endsWith(":free") || (m.model_price === 0 && m.model_ratio === 0),
              context_window:
                typeof meta.contextWindow === "number" ? meta.contextWindow : null,
              supports_structured_outputs: Boolean(
                meta.supportsResponseFormat || meta.structured_outputs
              ),
              is_text: outputModalities.length === 0 || outputModalities.includes("text"),
            };
          })
          .filter((m) => m.is_text && m.supports_structured_outputs)
          .map(({ id, is_free, context_window, supports_structured_outputs }) => ({
            id,
            is_free,
            context_window,
            supports_structured_outputs,
          }));

        if (parsedModels.length > 0) {
          catalogCache = {
            cachedAt: new Date(now).toISOString(),
            expiresAtMs: now + CACHE_TTL_MS,
            models: parsedModels,
          };
        }
      }
    } catch {
      // Fall back to approved static pools below without failing the endpoint
    }
  }

  const fallbackModels = Array.from(
    new Set([...GENERATOR_MODEL_POOL, ...VERIFIER_MODEL_POOL])
  ).map((id) => ({
    id,
    is_free: id.endsWith(":free"),
    context_window: null,
    supports_structured_outputs: true,
  }));

  return NextResponse.json({
    cached_at: catalogCache?.cachedAt ?? null,
    catalog_source: catalogCache ? "unorouter_live_pricing" : "approved_fallback_pool",
    default_generator: GENERATOR_MODEL_POOL[0],
    default_verifier: VERIFIER_MODEL_POOL[0],
    generator_pool: GENERATOR_MODEL_POOL,
    verifier_pool: VERIFIER_MODEL_POOL,
    models: catalogCache?.models ?? fallbackModels,
  });
}
