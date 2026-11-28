import { describe, expect, it } from "vitest";
import { UnoRouterClient } from "../unorouter/client";
import { ingestDocument } from "./ingest";
import { runVerificationPipeline } from "./pipeline";

describe("Phase 5A Contradiction & Evidence Validation", () => {
  it("detects genuine factual contradiction, respects resolved precedence, keeps unanswerable claims UNVERIFIED, and enforces deterministic quote authority", async () => {
    // 1. Unmistakable conflicting factual statement (no precedence clause)
    const specA = await ingestDocument({
      title: "Hardware Spec v2",
      format: "txt",
      rawText:
        "Battery Specification: The sensor node operates for 14 days on a single charge under standard polling.",
    });
    const specB = await ingestDocument({
      title: "Field Test Report",
      format: "txt",
      rawText:
        "Field Summary: Across 40 units, the sensor node operates for 5 days on a single charge under standard polling.",
    });

    // 2. Explicit precedence/override clause resolving an apparent conflict
    const policyBase = await ingestDocument({
      title: "Base Policy",
      format: "txt",
      rawText:
        "Retention: Standard logs are retained for 30 days. Order of Precedence: In the event of conflict, the Regional Annex supersedes this Base Policy.",
    });
    const policyAnnex = await ingestDocument({
      title: "Regional Annex",
      format: "txt",
      rawText:
        "Regional Retention: Notwithstanding the 30-day baseline, Regional Annex requires 90-day log retention and controls under the Order of Precedence.",
    });

    let call = 0;
    const mockedClient = new UnoRouterClient({
      apiKey: "mock-key",
      fetchImpl: async () => {
        call++;
        if (call === 1) {
          // Stage 1: Generator
          return new Response(
            JSON.stringify({
              choices: [
                {
                  message: {
                    content: JSON.stringify({
                      answer_markdown:
                        "Battery life is disputed (14 days vs 5 days). Log retention is 90 days per Regional Annex precedence. Encryption key rotation is undocumented.",
                      atomic_claims: [
                        {
                          claim_text: "Sensor node battery life is 14 days.",
                          proposed_quotes: [],
                        },
                        {
                          claim_text: "Regional log retention is 90 days by explicit precedence.",
                          proposed_quotes: [],
                        },
                        {
                          claim_text: "Encryption keys rotate every 7 days.",
                          proposed_quotes: [],
                        },
                        {
                          claim_text: "Device is IP68 waterproof.",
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

        // Stage 2: Independent Verifier
        // Note: Verifier attempts to mark "Device is IP68 waterproof" as SUPPORTED with a fabricated quote!
        // Deterministic Quote Guard MUST override the model and downgrade it to UNVERIFIED.
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    claims: [
                      {
                        claim_text: "Sensor node battery life is 14 days.",
                        verdict: "CONTRADICTED",
                        rationale:
                          "Hardware Spec v2 states 14 days, while Field Test Report observes 5 days.",
                        missing_evidence_note: null,
                        candidate_quotes: [
                          {
                            doc_id: specA.doc_id,
                            quote_text:
                              "the sensor node operates for 14 days on a single charge",
                          },
                          {
                            doc_id: specB.doc_id,
                            quote_text:
                              "the sensor node operates for 5 days on a single charge",
                          },
                        ],
                      },
                      {
                        claim_text:
                          "Regional log retention is 90 days by explicit precedence.",
                        verdict: "SUPPORTED",
                        rationale:
                          "Base Policy explicitly states Regional Annex supersedes it, and Regional Annex mandates 90-day retention.",
                        missing_evidence_note: null,
                        candidate_quotes: [
                          {
                            doc_id: policyBase.doc_id,
                            quote_text:
                              "In the event of conflict, the Regional Annex supersedes this Base Policy.",
                          },
                          {
                            doc_id: policyAnnex.doc_id,
                            quote_text:
                              "Regional Annex requires 90-day log retention and controls under the Order of Precedence.",
                          },
                        ],
                      },
                      {
                        claim_text: "Encryption keys rotate every 7 days.",
                        verdict: "UNVERIFIED",
                        rationale:
                          "No supplied document mentions encryption key rotation.",
                        missing_evidence_note:
                          "Key rotation policy is absent from all 4 sources.",
                        candidate_quotes: [],
                      },
                      {
                        claim_text: "Device is IP68 waterproof.",
                        verdict: "SUPPORTED",
                        rationale:
                          "Both models agreed this is likely true, citing a fabricated spec.",
                        missing_evidence_note: null,
                        candidate_quotes: [
                          {
                            doc_id: specA.doc_id,
                            quote_text: "The sensor node is rated IP68 waterproof.",
                          },
                        ],
                      },
                    ],
                    contradictions: [
                      {
                        topic: "Sensor Node Battery Life",
                        side_a: {
                          doc_id: specA.doc_id,
                          quote_text:
                            "the sensor node operates for 14 days on a single charge",
                          summary: "14 days (Hardware Spec v2)",
                        },
                        side_b: {
                          doc_id: specB.doc_id,
                          quote_text:
                            "the sensor node operates for 5 days on a single charge",
                          summary: "5 days (Field Test Report)",
                        },
                        explanation:
                          "Unresolved factual conflict between spec sheet and field test.",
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
      question:
        "What is the battery life, log retention policy, key rotation schedule, and IP68 rating?",
      sources: [specA, specB, policyBase, policyAnnex],
      client: mockedClient,
      runMode: "MOCKED",
    });

    // 1. Genuine contradiction detected & both sides deterministically verified
    expect(result.contradictions).toHaveLength(1);
    expect(result.contradictions[0]?.topic).toBe("Sensor Node Battery Life");
    expect(result.claims[0]?.verdict).toBe("CONTRADICTED");

    // 2. Resolved precedence is SUPPORTED and NOT falsely flagged as an unresolved contradiction
    expect(result.claims[1]?.verdict).toBe("SUPPORTED");
    expect(result.claims[1]?.evidence).toHaveLength(2);

    // 3. Unanswerable claim remains UNVERIFIED
    expect(result.claims[2]?.verdict).toBe("UNVERIFIED");

    // 4. Invalid/fabricated quote CANNOT become SUPPORTED even if models claim it is
    expect(result.claims[3]?.verdict).toBe("UNVERIFIED");
    expect(result.claims[3]?.downgraded).toBe(true);
    expect(result.claims[3]?.original_llm_verdict).toBe("SUPPORTED");
    expect(result.claims[3]?.evidence).toHaveLength(0);
  });
});
