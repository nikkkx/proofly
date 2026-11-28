import { describe, expect, it } from "vitest";
import { UnoRouterClient } from "../unorouter/client";
import { ingestDocument } from "./ingest";
import { runVerificationPipeline } from "./pipeline";

describe("runVerificationPipeline (Mocked UnoRouter Integration)", () => {
  it("verifies contradictions, downgrades fabricated quotes, and suppresses fake contradiction cards", async () => {
    const doc1 = await ingestDocument({
      title: "MSA",
      format: "txt",
      rawText:
        "Section 8.2: Vendor must notify Customer within 72 hours of any confirmed data breach.",
    });
    const doc2 = await ingestDocument({
      title: "Security Addendum",
      format: "txt",
      rawText:
        "Section 4.1: Vendor must notify Customer within 24 hours of any confirmed data breach.",
    });

    let callNum = 0;
    const mockedClient = new UnoRouterClient({
      apiKey: "mock-key",
      fetchImpl: async () => {
        callNum++;
        if (callNum === 1) {
          // Stage 1: Generator
          return new Response(
            JSON.stringify({
              choices: [
                {
                  message: {
                    content: JSON.stringify({
                      answer_markdown:
                        "The MSA states 72 hours while the Security Addendum states 24 hours. Vendor is also ISO-27001 certified.",
                      atomic_claims: [
                        {
                          claim_text: "Breach notification timelines conflict (72h vs 24h).",
                          proposed_quotes: [],
                        },
                        {
                          claim_text: "Vendor is ISO-27001 certified.",
                          proposed_quotes: [],
                        },
                      ],
                    }),
                  },
                },
              ],
            }),
            { status: 200 }
          );
        }

        // Stage 2: Verifier (attempts 1 real contradiction, 1 fabricated quote claim, 1 fake contradiction)
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    claims: [
                      {
                        claim_text: "Breach notification timelines conflict (72h vs 24h).",
                        verdict: "CONTRADICTED",
                        rationale: "MSA says 72 hours; Security Addendum says 24 hours.",
                        missing_evidence_note: null,
                        candidate_quotes: [
                          {
                            doc_id: doc1.doc_id,
                            quote_text: "notify Customer within 72 hours",
                          },
                          {
                            doc_id: doc2.doc_id,
                            quote_text: "notify Customer within 24 hours",
                          },
                        ],
                      },
                      {
                        claim_text: "Vendor is ISO-27001 certified.",
                        verdict: "SUPPORTED",
                        rationale: "Model hallucinated a quote.",
                        missing_evidence_note: null,
                        candidate_quotes: [
                          {
                            doc_id: doc1.doc_id,
                            quote_text: "Vendor holds active ISO-27001 certification",
                          },
                        ],
                      },
                    ],
                    contradictions: [
                      {
                        topic: "Breach Notification Window",
                        side_a: {
                          doc_id: doc1.doc_id,
                          quote_text: "notify Customer within 72 hours",
                          summary: "72 hours",
                        },
                        side_b: {
                          doc_id: doc2.doc_id,
                          quote_text: "notify Customer within 24 hours",
                          summary: "24 hours",
                        },
                        explanation: "Conflicting breach notice windows.",
                      },
                      {
                        topic: "Fabricated Conflict",
                        side_a: {
                          doc_id: doc1.doc_id,
                          quote_text: "notify Customer within 72 hours",
                          summary: "Real",
                        },
                        side_b: {
                          doc_id: doc2.doc_id,
                          quote_text: "This quote does not exist anywhere",
                          summary: "Fake",
                        },
                        explanation: "Should be suppressed.",
                      },
                    ],
                  }),
                },
              },
            ],
          }),
          { status: 200 }
        );
      },
    });

    const result = await runVerificationPipeline({
      question: "What are the breach notification timelines?",
      sources: [doc1, doc2],
      client: mockedClient,
      runMode: "MOCKED",
    });

    expect(result.verification_status).toBe("COMPLETE");
    expect(result.claims[0]?.verdict).toBe("CONTRADICTED");
    expect(result.claims[0]?.evidence).toHaveLength(2);

    // Fabricated quote claim MUST be downgraded to UNVERIFIED
    expect(result.claims[1]?.verdict).toBe("UNVERIFIED");
    expect(result.claims[1]?.downgraded).toBe(true);
    expect(result.claims[1]?.evidence).toHaveLength(0);

    // Real contradiction kept; fake contradiction suppressed
    expect(result.contradictions).toHaveLength(1);
    expect(result.contradictions[0]?.topic).toBe("Breach Notification Window");
    expect(result.telemetry.deterministic_checks.suppressed_contradictions).toBe(1);
    expect(result.telemetry.deterministic_checks.downgraded_claims).toBe(1);
  });

  it("returns DEGRADED with VERIFICATION_UNAVAILABLE when Verifier returns invalid JSON", async () => {
    const doc1 = await ingestDocument({
      title: "Doc1",
      format: "txt",
      rawText: "System uptime target is 99.9% monthly.",
    });

    let callNum = 0;
    const mockedClient = new UnoRouterClient({
      apiKey: "mock-key",
      fetchImpl: async () => {
        callNum++;
        if (callNum === 1) {
          return new Response(
            JSON.stringify({
              choices: [
                {
                  message: {
                    content: JSON.stringify({
                      answer_markdown: "Uptime is 99.9%.",
                      atomic_claims: [
                        { claim_text: "Uptime is 99.9%.", proposed_quotes: [] },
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
          JSON.stringify({ choices: [{ message: { content: "NOT JSON" } }] }),
          { status: 200 }
        );
      },
    });

    const result = await runVerificationPipeline({
      question: "What is uptime?",
      sources: [doc1],
      client: mockedClient,
      runMode: "MOCKED",
    });

    expect(result.verification_status).toBe("DEGRADED");
    expect(result.claims[0]?.verdict).toBe("VERIFICATION_UNAVAILABLE");
  });
});
