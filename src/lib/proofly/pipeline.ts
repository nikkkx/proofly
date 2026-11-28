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
  ResolvedPrecedence,
  SourceDocument,
  ValidatedEvidence,
  VerifiedClaim,
  VerifiedContradiction,
} from "./types.ts";

export type PipelineStageEvent =
  | { stage: "ingest"; message: string }
  | { stage: "understand"; model: string; message: string }
  | { stage: "answer"; answer_markdown: string; generator_model: string; latency_ms: number }
  | { stage: "challenge"; model: string }
  | { stage: "reconcile"; message: string }
  | { stage: "validate"; message: string };

export interface RunAuditPipelineParams {
  question: string;
  sources: SourceDocument[];
  client: UnoRouterClient;
  generatorModel?: string;
  verifierModel?: string;
  runMode?: "LIVE" | "MOCKED";
  onStage?: (event: PipelineStageEvent) => void;
}

function buildFallbackExecutiveFinding(params: {
  claims: VerifiedClaim[];
  contradictions: VerifiedContradiction[];
}): string {
  const contradicted = params.contradictions.length;
  const unverified = params.claims.filter((c) => c.verdict === "UNVERIFIED").length;
  const supported = params.claims.filter((c) => c.verdict === "SUPPORTED").length;

  if (contradicted > 0 || unverified > 0) {
    return `Investigation complete: ${contradicted} unresolved contradiction(s) and ${unverified} unverified gap(s) detected across ${params.claims.length} evaluated claim(s) (${supported} fully supported).`;
  }
  return `Investigation complete: ${supported} of ${params.claims.length} claim(s) verified against supplied evidence with no unresolved contradictions.`;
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

  // Stage A: INGEST (confirm corpus indexed)
  params.onStage?.({
    stage: "ingest",
    message: `Indexed ${params.sources.length} source(s) for cross-document investigation.`,
  });

  // Stage B: UNDERSTAND (Multi-Doc BM25 Retrieval + Stage 1 Generator)
  params.onStage?.({
    stage: "understand",
    model: params.generatorModel ?? "mistral-small-3.2:free",
    message: `Retrieving passages and extracting atomic claims...`,
  });
  const retrieval = retrieveMultiDocBM25(params.question, params.sources);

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

  // Stage C: CHALLENGE (Independent Verifier Model Family B)
  params.onStage?.({
    stage: "challenge",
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

  // Honest DEGRADED fallback when Verifier fails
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
      what_would_change_conclusion:
        "Re-run with an available verifier model or valid UnoRouter quota to complete independent verification.",
      supporting_evidence: [],
      counter_evidence: [],
      evidence: [],
      rejected_quotes: [],
      model_contributions: {
        stage1_proposal: `Proposed by ${genResult.modelUsed} with ${c.proposed_quotes.length} candidate quote(s).`,
        stage2_challenge: "Independent challenge unavailable (verifier failed or rate-limited).",
        deterministic_status: "Skipped because verifier stage did not complete.",
      },
    }));

    return {
      audit_id: auditId,
      question: params.question,
      run_mode: params.runMode ?? "LIVE",
      verification_status: "DEGRADED",
      executive_finding:
        "Verification degraded: Stage 1 proposed claims, but the independent verifier did not complete. Claims are marked VERIFICATION_UNAVAILABLE.",
      answer_markdown: genData.answer_markdown,
      claims: degradedClaims,
      contradictions: [],
      resolved_precedences: [],
      unresolved_questions: [
        "Independent cross-model verification could not complete for these claims.",
      ],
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

  // Stage D: RECONCILE (Contradictions vs Precedences)
  params.onStage?.({
    stage: "reconcile",
    message: "Reconciling cross-document conflicts and precedence clauses...",
  });

  // Stage E: VALIDATE (Deterministic Quote & Offset Guardrail)
  params.onStage?.({
    stage: "validate",
    message: "Running deterministic substring and offset verification...",
  });

  let totalQuotesProposed = 0;
  let verifiedQuotesCount = 0;
  let rejectedQuotesCount = 0;
  let downgradedClaimsCount = 0;

  const claims: VerifiedClaim[] = verifierData.claims.map((c, idx) => {
    const supportingEvidence: ValidatedEvidence[] = [];
    const counterEvidence: ValidatedEvidence[] = [];
    const rejectedQuotes: RejectedQuote[] = [];

    const supportingCandidates =
      c.supporting_quotes ?? (c.verdict !== "CONTRADICTED" ? c.candidate_quotes ?? [] : []);
    const counterCandidates =
      c.counter_quotes ?? (c.verdict === "CONTRADICTED" ? c.candidate_quotes ?? [] : []);

    for (const cq of supportingCandidates) {
      totalQuotesProposed++;
      const outcome = validateCandidateQuote(cq, docsById, chunksById);
      if (outcome.ok) {
        verifiedQuotesCount++;
        supportingEvidence.push(outcome.evidence);
      } else {
        rejectedQuotesCount++;
        rejectedQuotes.push(outcome.rejected);
      }
    }

    for (const cq of counterCandidates) {
      totalQuotesProposed++;
      const outcome = validateCandidateQuote(cq, docsById, chunksById);
      if (outcome.ok) {
        verifiedQuotesCount++;
        counterEvidence.push(outcome.evidence);
      } else {
        rejectedQuotesCount++;
        rejectedQuotes.push(outcome.rejected);
      }
    }

    const combinedEvidence = [...supportingEvidence, ...counterEvidence];
    const guardrail = applyDeterministicClaimGuardrail({
      llmVerdict: c.verdict,
      validatedEvidence: combinedEvidence,
      rejectedQuotes,
    });
    if (guardrail.downgraded) downgradedClaimsCount++;

    const deterministicStatus = guardrail.downgraded
      ? `Downgraded ${c.verdict} -> ${guardrail.finalVerdict}: ${guardrail.downgradeReason}`
      : combinedEvidence.length > 0
        ? `Verified ${combinedEvidence.length} quote(s) deterministically (${rejectedQuotes.length} rejected).`
        : "No supporting quotes claimed; UNVERIFIED status preserved.";

    return {
      claim_id: `clm_${idx + 1}`,
      text: c.claim_text,
      verdict: guardrail.finalVerdict,
      original_llm_verdict: c.verdict,
      downgraded: guardrail.downgraded,
      downgrade_reason: guardrail.downgradeReason,
      rationale: c.rationale,
      missing_evidence_note: c.missing_evidence_note ?? null,
      what_would_change_conclusion:
        c.what_would_change_conclusion ??
        (guardrail.finalVerdict === "UNVERIFIED"
          ? c.missing_evidence_note ??
            "Provide a source document explicitly addressing this claim."
          : null),
      supporting_evidence: supportingEvidence,
      counter_evidence: counterEvidence,
      evidence: combinedEvidence,
      rejected_quotes: rejectedQuotes,
      model_contributions: {
        stage1_proposal: `Extracted by ${genResult.modelUsed} from retrieved multi-doc context.`,
        stage2_challenge:
          c.stage2_challenge ??
          `Audited independently by ${verifierModel} as ${c.verdict}.`,
        deterministic_status: deterministicStatus,
      },
    };
  });

  // Validate Contradiction Cards deterministically on BOTH sides
  let suppressedContradictions = 0;
  const contradictions: VerifiedContradiction[] = [];

  for (const con of verifierData.contradictions) {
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

  // Validate Resolved Precedence clauses deterministically
  const resolvedPrecedences: ResolvedPrecedence[] = [];
  for (const prec of verifierData.resolved_precedences ?? []) {
    const validEv: ValidatedEvidence[] = [];
    for (const cq of prec.candidate_quotes) {
      totalQuotesProposed++;
      const outcome = validateCandidateQuote(cq, docsById, chunksById);
      if (outcome.ok) {
        verifiedQuotesCount++;
        validEv.push(outcome.evidence);
      } else {
        rejectedQuotesCount++;
      }
    }
    if (validEv.length > 0) {
      resolvedPrecedences.push({
        precedence_id: `prec_${resolvedPrecedences.length + 1}`,
        topic: prec.topic,
        controlling_doc_title: prec.controlling_doc_title,
        explanation: prec.explanation,
        evidence: validEv,
      });
    }
  }

  const executiveFinding =
    verifierData.executive_finding?.trim() ||
    buildFallbackExecutiveFinding({ claims, contradictions });

  const unresolvedQuestions =
    verifierData.unresolved_questions && verifierData.unresolved_questions.length > 0
      ? verifierData.unresolved_questions
      : claims
          .filter((c) => c.verdict === "UNVERIFIED" && c.what_would_change_conclusion)
          .map((c) => c.what_would_change_conclusion as string);

  return {
    audit_id: auditId,
    question: params.question,
    run_mode: params.runMode ?? "LIVE",
    verification_status: verificationStatus,
    executive_finding: executiveFinding,
    answer_markdown: genData.answer_markdown,
    claims,
    contradictions,
    resolved_precedences: resolvedPrecedences,
    unresolved_questions: unresolvedQuestions,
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
