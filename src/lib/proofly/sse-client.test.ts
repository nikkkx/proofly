import { describe, expect, it } from "vitest";
import { streamAuditSse } from "./sse-client";
import type { AuditResult } from "./types";

describe("streamAuditSse", () => {
  it("parses SSE events split across arbitrary partial chunks", async () => {
    const encoder = new TextEncoder();
    const fullSse =
      'event: stage\ndata: {"stage":"retrieving"}\n\n' +
      'event: answer\ndata: {"answer_markdown":"Hello","generator_model":"mistral","latency_ms":100}\n\n' +
      'event: complete\ndata: {"audit_id":"aud_1","question":"q","run_mode":"LIVE","verification_status":"COMPLETE","answer_markdown":"Hello","claims":[],"contradictions":[],"retrieval_limitations":[],"telemetry":{"generator":{"model":"m","latency_ms":1,"fallback_used":false},"verifier":{"model":"v","latency_ms":1,"fallback_used":false},"deterministic_checks":{"total_quotes_proposed":0,"verified_quotes":0,"rejected_quotes":0,"downgraded_claims":0,"suppressed_contradictions":0}}}\n\n';

    // Split into tiny 11-byte chunks
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        for (let i = 0; i < fullSse.length; i += 11) {
          controller.enqueue(encoder.encode(fullSse.slice(i, i + 11)));
        }
        controller.close();
      },
    });

    const stages: string[] = [];
    let answer = "";
    let completed: AuditResult | null = null;

    await streamAuditSse({
      question: "q",
      sources: [],
      fetchImpl: async () =>
        new Response(stream, {
          status: 200,
          headers: { "Content-Type": "text/event-stream" },
        }),
      callbacks: {
        onStage: (s) => stages.push(s.stage),
        onAnswer: (a) => {
          answer = a.answer_markdown;
        },
        onComplete: (r) => {
          completed = r;
        },
      },
    });

    expect(stages).toEqual(["retrieving"]);
    expect(answer).toBe("Hello");
    expect((completed as AuditResult | null)?.audit_id).toBe("aud_1");
  });

  it("reports STREAM_INTERRUPTED when stream closes before terminal event", async () => {
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(
          encoder.encode('event: stage\ndata: {"stage":"retrieving"}\n\n')
        );
        controller.close();
      },
    });

    let errCode = "";
    await streamAuditSse({
      question: "q",
      sources: [],
      fetchImpl: async () => new Response(stream, { status: 200 }),
      callbacks: {
        onError: (e) => {
          errCode = e.code;
        },
      },
    });

    expect(errCode).toBe("STREAM_INTERRUPTED");
  });

  it("handles non-200 JSON errors cleanly", async () => {
    let err: { code: string; message: string } | null = null;
    await streamAuditSse({
      question: "q",
      sources: [],
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            error: { code: "MISSING_KEY", message: "No key" },
          }),
          { status: 401 }
        ),
      callbacks: {
        onError: (e) => {
          err = e;
        },
      },
    });

    expect(err).toEqual({ code: "MISSING_KEY", message: "No key" });
  });
});
