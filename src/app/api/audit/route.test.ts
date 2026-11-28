import { afterEach, describe, expect, it, vi } from "vitest";
import { ingestDocument } from "@/lib/proofly/ingest";
import { POST as auditPost } from "./route";

function parseSseStream(raw: string): Array<{ event: string; data: unknown }> {
  const blocks = raw.split("\n\n").filter((b) => b.trim().length > 0);
  return blocks.map((block) => {
    const lines = block.split("\n");
    const eventLine = lines.find((l) => l.startsWith("event:"));
    const dataLine = lines.find((l) => l.startsWith("data:"));
    return {
      event: eventLine ? eventLine.slice(6).trim() : "",
      data: dataLine ? JSON.parse(dataLine.slice(5).trim()) : null,
    };
  });
}

describe("POST /api/audit (SSE)", () => {
  const origDemoKey = process.env.UNOROUTER_DEMO_API_KEY;
  const origApiKey = process.env.UNOROUTER_API_KEY;

  afterEach(() => {
    vi.restoreAllMocks();
    process.env.UNOROUTER_DEMO_API_KEY = origDemoKey;
    process.env.UNOROUTER_API_KEY = origApiKey;
  });

  it("rejects invalid requests with 400", async () => {
    const req = new Request("http://localhost/api/audit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: "", sources: [] }),
    });
    const res = await auditPost(req);
    expect(res.status).toBe(400);
    const json = (await res.json()) as { error: { code: string } };
    expect(json.error.code).toBe("MISSING_QUESTION");
  });

  it("returns 401 MISSING_KEY when no API key is configured", async () => {
    delete process.env.UNOROUTER_DEMO_API_KEY;
    delete process.env.UNOROUTER_API_KEY;

    const doc = await ingestDocument({
      title: "Doc1",
      format: "txt",
      rawText: "Vendor SLA is 99.9% monthly uptime.",
    });

    const req = new Request("http://localhost/api/audit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: "What is SLA?", sources: [doc] }),
    });
    const res = await auditPost(req);
    expect(res.status).toBe(401);
    const json = (await res.json()) as { error: { code: string } };
    expect(json.error.code).toBe("MISSING_KEY");
  });

  it("streams ordered SSE events and completes with LIVE AuditResult", async () => {
    const doc = await ingestDocument({
      title: "SLA",
      format: "txt",
      rawText: "Vendor guarantees 99.9% monthly uptime for Production API.",
    });

    let call = 0;
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => {
      call++;
      if (call === 1) {
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    answer_markdown: "Uptime is 99.9% monthly.",
                    atomic_claims: [
                      { claim_text: "Uptime is 99.9% monthly.", proposed_quotes: [] },
                    ],
                  }),
                },
              },
            ],
          }),
          { status: 200 }
        );
      }
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  claims: [
                    {
                      claim_text: "Uptime is 99.9% monthly.",
                      verdict: "SUPPORTED",
                      rationale: "Directly stated in SLA.",
                      missing_evidence_note: null,
                      candidate_quotes: [
                        {
                          doc_id: doc.doc_id,
                          quote_text: "Vendor guarantees 99.9% monthly uptime",
                        },
                      ],
                    },
                  ],
                  contradictions: [],
                }),
              },
            },
          ],
        }),
        { status: 200 }
      );
    });

    const req = new Request("http://localhost/api/audit", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-UnoRouter-Key": "sk-test-byo-key-12345",
      },
      body: JSON.stringify({ question: "What is uptime?", sources: [doc] }),
    });

    const res = await auditPost(req);
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toContain("text/event-stream");

    const raw = await res.text();
    const events = parseSseStream(raw);
    expect(events.map((e) => e.event)).toEqual([
      "stage",
      "stage",
      "answer",
      "stage",
      "stage",
      "stage",
      "complete",
    ]);

    const completePayload = events[6]?.data as {
      run_mode: string;
      verification_status: string;
      claims: Array<{ verdict: string }>;
    };
    expect(completePayload.run_mode).toBe("LIVE");
    expect(completePayload.verification_status).toBe("COMPLETE");
    expect(completePayload.claims[0]?.verdict).toBe("SUPPORTED");
  });

  it("redacts API keys in SSE error events when Generator fails with 401", async () => {
    const doc = await ingestDocument({
      title: "Doc1",
      format: "txt",
      rawText: "Some valid evidence text here.",
    });

    vi.spyOn(globalThis, "fetch").mockImplementation(async () => {
      return new Response("Unauthorized Bearer sk-secret-leak-99999", {
        status: 401,
      });
    });

    const req = new Request("http://localhost/api/audit", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-UnoRouter-Key": "sk-secret-leak-99999",
      },
      body: JSON.stringify({ question: "Check?", sources: [doc] }),
    });

    const res = await auditPost(req);
    const raw = await res.text();
    expect(raw).not.toContain("sk-secret-leak-99999");

    const events = parseSseStream(raw);
    const errEvt = events.find((e) => e.event === "error");
    expect(errEvt).toBeDefined();
    expect((errEvt?.data as { code: string }).code).toBe("AUTHENTICATION");
  });

  it("handles source payload missing optional chunks/page_ranges arrays safely", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  answer_markdown: "No chunks.",
                  atomic_claims: [],
                }),
              },
            },
          ],
        }),
        { status: 200 }
      )
    );

    const req = new Request("http://localhost/api/audit", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-UnoRouter-Key": "sk-test-key",
      },
      body: JSON.stringify({
        question: "Test?",
        sources: [{ doc_id: "doc_1", title: "Minimal", normalized_text: "Some text." }],
      }),
    });

    const res = await auditPost(req);
    expect(res.status).toBe(200);
    const raw = await res.text();
    expect(raw).toContain("event: complete");
  });
});
