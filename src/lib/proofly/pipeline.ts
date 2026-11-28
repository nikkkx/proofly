import crypto from "node:crypto";
import type { UnoRouterClient } from "../unorouter/client.ts";
import { retrieveMultiDocBM25 } from "./bm25.ts";
import {
  buildGeneratorMessages,
  buildVerifierMessages,
  isGeneratorOutput,
  isVerifierOutput,
  type VerifierOutput,
} from "./prompts.ts";
import {
  applyDeterministicClaimGuardrail,
  validateCandidateQuote,
} from "./quote-validator.ts";
import type {
  AuditResult,
  DocumentChunk,
  RejectedQuote,
  SourceDocument,
  ValidatedEvidence,
  VerifiedClaim,
  VerifiedContradiction,
} from "./types.ts";

export type PipelineStageEvent =
  | { stage: "retrieving"; message: string }
  | { stage: "generating"; model: string }
  | { stage: "answer"; answer_markdown: string; generator_model: string; latency_ms: number }
  | { stage: "verifying"; model: string };

export interface RunAuditPipelineParams {
  question: string;
  sources: SourceDocument[];
  client: UnoRouterClient;
  generatorModel?: string;
  verifierModel?: string;
  runMode?: "LIVE" | "MOCKED";
  onStage?: (event: PipelineStageEvent) => void;
}

export async function runVerificationPipeline(
  params: RunAuditPipelineParams
): Promise<AuditResult> {
  const auditId = `aud_${crypto.randomBytes(5).toString("hex")}`;
  const docsById = new Map<string, SourceDocument>(
    params.sources.map((d) => [d.doc_id, d])
  );
  const chunksById = new Map<string, DocumentChunk>(
    params.sources.flatMap((d) => d.chunks.map((c) => [c.chunk_id, c]))
  );

  // 1. Multi-Doc BM25 Retrieval
  params.onStage?.({
    stage: "retrieving",
    message: `Searching ${params.sources.length} source document(s)...`,
  });
  const retrieval = retrieveMultiDocBM25(params.question, params.sources);

  // 2. Stage 1: Generator (Model Family A)
  params.onStage?.({
    stage: "generating",
    model: params.generatorModel ?? "mistral-small-3.2:free",
  });
  const { data: genData, result: genResult } = await params.client.completeJson({
    role: "generator",
    primaryModel: params.generatorModel,
    messages: buildGeneratorMessages(params.question, retrieval.chunks),
    validate: isGeneratorOutput,
  });

  params.onStage?.({
    stage: "answer",
    answer_markdown: genData.answer_markdown,
    generator_model: genResult.modelUsed,
    latency_ms: genResult.totalLatencyMs,
  });

  const proposedClaimTexts = genData.atomic_claims.map((c) => c.claim_text);

  // 3. Stage 2: Independent Verifier & Contradiction Auditor (Model Family B)
  params.onStage?.({
    stage: "verifying",
    model: params.verifierModel ?? "claude-haiku-4.5:free",
  });
  let verifierData: VerifierOutput | null = null;
  let verifierModel = params.verifierModel ?? "unavailable";
  let verifierLatency = 0;
  let verifierFallback = false;
  let verificationStatus: "COMPLETE" | "DEGRADED" = "COMPLETE";

  try {
    const verRes = await params.client.completeJson({
      role: "verifier",
      primaryModel: params.verifierModel,
      messages: buildVerifierMessages({
        question: params.question,
        generatorAnswer: genData.answer_markdown,
        proposedClaims: proposedClaimTexts,
        chunks: retrieval.chunks,
      }),
      validate: isVerifierOutput,
    });
    verifierData = verRes.data;
    verifierModel = verRes.result.modelUsed;
    verifierLatency = verRes.result.totalLatencyMs;
    verifierFallback = verRes.result.fallbackUsed;
  } catch {
    verificationStatus = "DEGRADED";
  }

  // If Verifier failed, return DEGRADED with VERIFICATION_UNAVAILABLE (never mark SUPPORTED)
  if (!verifierData) {
    const degradedClaims: VerifiedClaim[] = genData.atomic_claims.map((c, idx) => ({
      claim_id: `clm_${idx + 1}`,
      text: c.claim_text,
      verdict: "VERIFICATION_UNAVAILABLE",
      original_llm_verdict: "VERIFICATION_UNAVAILABLE",
      downgraded: false,
      downgrade_reason: null,
      rationale: "Independent verifier stage failed or returned invalid JSON.",
      missing_evidence_note: c.uncertainty_note ?? null,
      evidence: [],
      rejected_quotes: [],
    }));

    return {
      audit_id: auditId,
      question: params.question,
      run_mode: params.runMode ?? "LIVE",
      verification_status: "DEGRADED",
      answer_markdown: genData.answer_markdown,
      claims: degradedClaims,
      contradictions: [],
      retrieval_limitations: retrieval.limitations,
      telemetry: {
        generator: {
          model: genResult.modelUsed,
          latency_ms: genResult.totalLatencyMs,
          fallback_used: genResult.fallbackUsed,
        },
        verifier: {
          model: verifierModel,
          latency_ms: verifierLatency,
          fallback_used: verifierFallback,
        },
        deterministic_checks: {
          total_quotes_proposed: 0,
          verified_quotes: 0,
          rejected_quotes: 0,
          downgraded_claims: 0,
          suppressed_contradictions: 0,
        },
      },
    };
  }

  // 4. Stage 3: Deterministic Quote & Offset Validation (Final Authority)
  let totalQuotesProposed = 0;
  let verifiedQuotesCount = 0;
  let rejectedQuotesCount = 0;
  let downgradedClaimsCount = 0;

  const claims: VerifiedClaim[] = verifierData.claims.map((c, idx) => {
    const validatedEvidence: ValidatedEvidence[] = [];
    const rejectedQuotes: RejectedQuote[] = [];

    for (const cq of c.candidate_quotes) {
      totalQuotesProposed++;
      const outcome = validateCandidateQuote(cq, docsById, chunksById);
      if (outcome.ok) {
        verifiedQuotesCount++;
        validatedEvidence.push(outcome.evidence);
      } else {
        rejectedQuotesCount++;
        rejectedQuotes.push(outcome.rejected);
      }
    }

    const guardrail = applyDeterministicClaimGuardrail({
      llmVerdict: c.verdict,
      validatedEvidence,
      rejectedQuotes,
    });
    if (guardrail.downgraded) downgradedClaimsCount++;

    return {
      claim_id: `clm_${idx + 1}`,
      text: c.claim_text,
      verdict: guardrail.finalVerdict,
      original_llm_verdict: c.verdict,
      downgraded: guardrail.downgraded,
      downgrade_reason: guardrail.downgradeReason,
      rationale: c.rationale,
      missing_evidence_note: c.missing_evidence_note ?? null,
      evidence: validatedEvidence,
      rejected_quotes: rejectedQuotes,
    };
  });

  // Validate Contradiction Cards deterministically on BOTH sides
  let suppressedContradictions = 0;
  const contradictions: VerifiedContradiction[] = [];

  for (let i = 0; i < verifierData.contradictions.length; i++) {
    const con = verifierData.contradictions[i];
    totalQuotesProposed += 2;
    const resA = validateCandidateQuote(con.side_a, docsById, chunksById);
    const resB = validateCandidateQuote(con.side_b, docsById, chunksById);

    if (resA.ok) verifiedQuotesCount++;
    else rejectedQuotesCount++;

    if (resB.ok) verifiedQuotesCount++;
    else rejectedQuotesCount++;

    if (!resA.ok || !resB.ok) {
      suppressedContradictions++;
      continue;
    }

    contradictions.push({
      contradiction_id: `con_${contradictions.length + 1}`,
      topic: con.topic,
      side_a: {
        doc_id: resA.evidence.doc_id,
        doc_title: resA.evidence.doc_title,
        quote_text: resA.evidence.quote_text,
        start_char: resA.evidence.start_char,
        end_char: resA.evidence.end_char,
        page_number: resA.evidence.page_number,
        summary: con.side_a.summary,
      },
      side_b: {
        doc_id: resB.evidence.doc_id,
        doc_title: resB.evidence.doc_title,
        quote_text: resB.evidence.quote_text,
        start_char: resB.evidence.start_char,
        end_char: resB.evidence.end_char,
        page_number: resB.evidence.page_number,
        summary: con.side_b.summary,
      },
      explanation: con.explanation,
    });
  }

  return {
    audit_id: auditId,
    question: params.question,
    run_mode: params.runMode ?? "LIVE",
    verification_status: verificationStatus,
    answer_markdown: genData.answer_markdown,
    claims,
    contradictions,
    retrieval_limitations: retrieval.limitations,
    telemetry: {
      generator: {
        model: genResult.modelUsed,
        latency_ms: genResult.totalLatencyMs,
        fallback_used: genResult.fallbackUsed,
      },
      verifier: {
        model: verifierModel,
        latency_ms: verifierLatency,
        fallback_used: verifierFallback,
      },
      deterministic_checks: {
        total_quotes_proposed: totalQuotesProposed,
        verified_quotes: verifiedQuotesCount,
        rejected_quotes: rejectedQuotesCount,
        downgraded_claims: downgradedClaimsCount,
        suppressed_contradictions: suppressedContradictions,
      },
    },
  };
}
