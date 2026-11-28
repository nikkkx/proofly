import type { ChatMessage } from "../unorouter/types.ts";
import type { CandidateQuote, ClaimVerdict, RetrievedChunk } from "./types.ts";

export interface GeneratorOutput {
  answer_markdown: string;
  atomic_claims: Array<{
    claim_text: string;
    proposed_quotes: CandidateQuote[];
    uncertainty_note?: string | null;
  }>;
  uncertainty_summary?: string | null;
}

export interface VerifierOutput {
  executive_finding?: string;
  claims: Array<{
    claim_text: string;
    verdict: ClaimVerdict;
    rationale: string;
    missing_evidence_note?: string | null;
    what_would_change_conclusion?: string | null;
    stage2_challenge?: string | null;
    supporting_quotes?: CandidateQuote[];
    counter_quotes?: CandidateQuote[];
    candidate_quotes?: CandidateQuote[];
  }>;
  contradictions: Array<{
    topic: string;
    side_a: CandidateQuote & { summary: string };
    side_b: CandidateQuote & { summary: string };
    explanation: string;
  }>;
  resolved_precedences?: Array<{
    topic: string;
    controlling_doc_title: string;
    explanation: string;
    candidate_quotes: CandidateQuote[];
  }>;
  unresolved_questions?: string[];
}

const VALID_VERDICTS = new Set<string>([
  "SUPPORTED",
  "PARTIALLY_SUPPORTED",
  "CONTRADICTED",
  "UNVERIFIED",
]);

function formatEvidenceContext(chunks: RetrievedChunk[]): string {
  return chunks
    .map(({ chunk }) => {
      const pageLabel =
        chunk.page_number !== null
          ? chunk.page_end_number && chunk.page_end_number !== chunk.page_number
            ? `pages ${chunk.page_number}-${chunk.page_end_number}`
            : `page ${chunk.page_number}`
          : "no-page";
      return `[doc_id=${chunk.doc_id} | chunk_id=${chunk.chunk_id} | title="${chunk.doc_title}" | ${pageLabel}]\n${chunk.text}`;
    })
    .join("\n\n---\n\n");
}

export function buildGeneratorMessages(
  question: string,
  chunks: RetrievedChunk[]
): ChatMessage[] {
  const context = formatEvidenceContext(chunks);

  return [
    {
      role: "system",
      content: `You are PROOFLY Stage 1 (Generator). Answer the user's question strictly using the provided source passages.
Rules:
1. Never invent facts or citations outside the provided passages.
2. Decompose your answer into concise atomic claims.
3. For each atomic claim, propose exact verbatim quotes from the provided passages (including exact doc_id and chunk_id).
4. If evidence is missing or conflicting, explicitly note the uncertainty.
5. Return ONLY valid JSON matching this schema:
{
  "answer_markdown": "string",
  "atomic_claims": [
    {
      "claim_text": "string",
      "proposed_quotes": [{ "doc_id": "string", "chunk_id": "string", "quote_text": "string" }],
      "uncertainty_note": "string | null"
    }
  ],
  "uncertainty_summary": "string | null"
}`,
    },
    {
      role: "user",
      content: `Question: ${question}\n\nEvidence Passages:\n${context}`,
    },
  ];
}

export function buildVerifierMessages(params: {
  question: string;
  generatorAnswer: string;
  proposedClaims: string[];
  chunks: RetrievedChunk[];
}): ChatMessage[] {
  const context = formatEvidenceContext(params.chunks);
  const claimsList = params.proposedClaims
    .map((c, i) => `${i + 1}. ${c}`)
    .join("\n");

  return [
    {
      role: "system",
      content: `You are PROOFLY Stage 2 (Independent Challenger & Evidence Auditor).
You must independently challenge and audit each claim against the raw source passages. Never assume the Stage 1 Generator is correct.
Rules:
1. Classify each claim as exactly one of: SUPPORTED, PARTIALLY_SUPPORTED, CONTRADICTED, UNVERIFIED.
2. Use UNVERIFIED whenever evidence is missing or insufficient.
3. For each claim, separate exact verbatim quotes into "supporting_quotes" and "counter_quotes" copied character-for-character from the passages, with exact doc_id and chunk_id.
4. Explain what you challenged or confirmed in "stage2_challenge", and what missing evidence could change the verdict in "what_would_change_conclusion".
5. Identify explicit "contradictions" ONLY when two sources make genuinely conflicting factual claims with no explicit precedence clause resolving the conflict, and ONLY when both sides have verbatim quotes. If an explicit precedence clause resolves which document controls, put it in "resolved_precedences" instead of "contradictions".
6. Provide a crisp 1-2 sentence "executive_finding" and list any "unresolved_questions".
7. Return ONLY valid JSON matching this schema:
{
  "executive_finding": "string",
  "claims": [
    {
      "claim_text": "string",
      "verdict": "SUPPORTED | PARTIALLY_SUPPORTED | CONTRADICTED | UNVERIFIED",
      "rationale": "string",
      "stage2_challenge": "string",
      "missing_evidence_note": "string | null",
      "what_would_change_conclusion": "string | null",
      "supporting_quotes": [{ "doc_id": "string", "chunk_id": "string", "quote_text": "string" }],
      "counter_quotes": [{ "doc_id": "string", "chunk_id": "string", "quote_text": "string" }]
    }
  ],
  "contradictions": [
    {
      "topic": "string",
      "side_a": { "doc_id": "string", "chunk_id": "string", "quote_text": "string", "summary": "string" },
      "side_b": { "doc_id": "string", "chunk_id": "string", "quote_text": "string", "summary": "string" },
      "explanation": "string"
    }
  ],
  "resolved_precedences": [
    {
      "topic": "string",
      "controlling_doc_title": "string",
      "explanation": "string",
      "candidate_quotes": [{ "doc_id": "string", "chunk_id": "string", "quote_text": "string" }]
    }
  ],
  "unresolved_questions": ["string"]
}`,
    },
    {
      role: "user",
      content: `Question: ${params.question}\n\nStage 1 Answer:\n${params.generatorAnswer}\n\nAtomic Claims to Audit:\n${claimsList}\n\nRaw Source Passages:\n${context}`,
    },
  ];
}

function isCandidateQuote(val: unknown): val is CandidateQuote {
  if (typeof val !== "object" || val === null) return false;
  const obj = val as Record<string, unknown>;
  return typeof obj.doc_id === "string" && typeof obj.quote_text === "string";
}

export function isGeneratorOutput(val: unknown): val is GeneratorOutput {
  if (typeof val !== "object" || val === null) return false;
  const obj = val as Record<string, unknown>;
  if (typeof obj.answer_markdown !== "string") return false;
  if (!Array.isArray(obj.atomic_claims)) return false;

  return obj.atomic_claims.every((c) => {
    if (typeof c !== "object" || c === null) return false;
    const item = c as Record<string, unknown>;
    return (
      typeof item.claim_text === "string" &&
      Array.isArray(item.proposed_quotes) &&
      item.proposed_quotes.every(isCandidateQuote)
    );
  });
}

export function isVerifierOutput(val: unknown): val is VerifierOutput {
  if (typeof val !== "object" || val === null) return false;
  const obj = val as Record<string, unknown>;
  if (!Array.isArray(obj.claims) || !Array.isArray(obj.contradictions)) {
    return false;
  }

  const claimsOk = obj.claims.every((c) => {
    if (typeof c !== "object" || c === null) return false;
    const item = c as Record<string, unknown>;
    const hasQuotes =
      (Array.isArray(item.candidate_quotes) &&
        item.candidate_quotes.every(isCandidateQuote)) ||
      ((!item.supporting_quotes ||
        (Array.isArray(item.supporting_quotes) &&
          item.supporting_quotes.every(isCandidateQuote))) &&
        (!item.counter_quotes ||
          (Array.isArray(item.counter_quotes) &&
            item.counter_quotes.every(isCandidateQuote))) &&
        (Array.isArray(item.supporting_quotes) ||
          Array.isArray(item.counter_quotes)));

    return (
      typeof item.claim_text === "string" &&
      typeof item.verdict === "string" &&
      VALID_VERDICTS.has(item.verdict) &&
      typeof item.rationale === "string" &&
      hasQuotes
    );
  });

  const contradictionsOk = obj.contradictions.every((con) => {
    if (typeof con !== "object" || con === null) return false;
    const item = con as Record<string, unknown>;
    const sideA = item.side_a as Record<string, unknown> | undefined;
    const sideB = item.side_b as Record<string, unknown> | undefined;
    return (
      typeof item.topic === "string" &&
      typeof item.explanation === "string" &&
      isCandidateQuote(sideA) &&
      typeof sideA.summary === "string" &&
      isCandidateQuote(sideB) &&
      typeof sideB.summary === "string"
    );
  });

  return claimsOk && contradictionsOk;
}
