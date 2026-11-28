import { NextResponse } from "next/server";
import { CORPUS_LIMITS } from "@/lib/proofly/limits";
import { runVerificationPipeline } from "@/lib/proofly/pipeline";
import type { SourceDocument } from "@/lib/proofly/types";
import { UnoRouterClient } from "@/lib/unorouter/client";
import { sanitizeErrorMessage, UnoRouterError } from "@/lib/unorouter/errors";

export const maxDuration = 60;

function formatSseEvent(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

export async function POST(req: Request) {
  let body: {
    question?: string;
    sources?: SourceDocument[];
    config?: {
      generator_model?: string;
      verifier_model?: string;
    };
  };

  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { error: { code: "INVALID_JSON", message: "Malformed JSON request body." } },
      { status: 400 }
    );
  }

  const question = typeof body.question === "string" ? body.question.trim() : "";
  if (!question) {
    return NextResponse.json(
      { error: { code: "MISSING_QUESTION", message: "Question must be a non-empty string." } },
      { status: 400 }
    );
  }

  const rawSources = Array.isArray(body.sources) ? body.sources : [];
  if (rawSources.length === 0 || rawSources.length > CORPUS_LIMITS.MAX_DOCUMENTS) {
    return NextResponse.json(
      {
        error: {
          code: "INVALID_SOURCES",
          message: `Provide between 1 and ${CORPUS_LIMITS.MAX_DOCUMENTS} source documents.`,
        },
      },
      { status: 400 }
    );
  }

  const sources: SourceDocument[] = rawSources.map((s) => ({
    ...s,
    page_ranges: Array.isArray(s.page_ranges) ? s.page_ranges : [],
    chunks: Array.isArray(s.chunks) ? s.chunks : [],
  }));

  const totalChars = sources.reduce(
    (sum, s) => sum + (typeof s.normalized_text === "string" ? s.normalized_text.length : 0),
    0
  );
  if (totalChars === 0 || totalChars > CORPUS_LIMITS.MAX_TOTAL_CHARS) {
    return NextResponse.json(
      {
        error: {
          code: "CORPUS_LIMIT_EXCEEDED",
          message: `Total corpus size must be between 1 and ${CORPUS_LIMITS.MAX_TOTAL_CHARS} characters.`,
        },
      },
      { status: 400 }
    );
  }

  const headerKey = req.headers.get("x-unorouter-key")?.trim();
  const client = new UnoRouterClient({
    apiKey: headerKey || undefined,
  });

  if (!client.hasApiKey()) {
    return NextResponse.json(
      {
        error: {
          code: "MISSING_KEY",
          message:
            "No UnoRouter API key configured. Provide X-UnoRouter-Key header or configure UNOROUTER_API_KEY.",
        },
      },
      { status: 401 }
    );
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        if (req.signal.aborted) return;
        controller.enqueue(encoder.encode(formatSseEvent(event, data)));
      };

      try {
        const result = await runVerificationPipeline({
          question,
          sources,
          client,
          generatorModel: body.config?.generator_model,
          verifierModel: body.config?.verifier_model,
          runMode: "LIVE",
          onStage: (stageEvent) => {
            if (stageEvent.stage === "answer") {
              send("answer", {
                answer_markdown: stageEvent.answer_markdown,
                generator_model: stageEvent.generator_model,
                latency_ms: stageEvent.latency_ms,
              });
            } else {
              send("stage", stageEvent);
            }
          },
        });

        if (!req.signal.aborted) {
          send("complete", result);
        }
      } catch (err) {
        if (!req.signal.aborted) {
          if (err instanceof UnoRouterError) {
            send("error", {
              code: err.kind,
              message: err.message,
              status_code: err.statusCode ?? null,
              retry_after_ms: err.retryAfterMs ?? null,
            });
          } else {
            send("error", {
              code: "AUDIT_FAILED",
              message: sanitizeErrorMessage(
                err instanceof Error ? err.message : "Audit pipeline failed."
              ),
            });
          }
        }
      } finally {
        try {
          controller.close();
        } catch {
          // Ignore if already closed on client abort
        }
      }
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
