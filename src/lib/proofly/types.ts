export type SourceFormat = "txt" | "md" | "pdf" | "paste";

export interface PageRange {
  page_number: number;
  start_char: number;
  end_char: number;
}

export interface DocumentChunk {
  chunk_id: string;
  doc_id: string;
  doc_title: string;
  chunk_index: number;
  start_char: number;
  end_char: number;
  page_number: number | null;
  page_end_number: number | null;
  text: string;
}

export interface SourceDocument {
  doc_id: string;
  title: string;
  format: SourceFormat;
  sha256: string;
  char_count: number;
  page_count: number | null;
  page_ranges: PageRange[];
  normalized_text: string;
  chunks: DocumentChunk[];
}

export interface RetrievedChunk {
  chunk: DocumentChunk;
  score: number;
  matched_terms: string[];
}

export interface RetrievalResult {
  chunks: RetrievedChunk[];
  total_chunks_searched: number;
  docs_covered: string[];
  limitations: string[];
}

export type ClaimVerdict =
  | "SUPPORTED"
  | "PARTIALLY_SUPPORTED"
  | "CONTRADICTED"
  | "UNVERIFIED"
  | "VERIFICATION_UNAVAILABLE";

export interface CandidateQuote {
  doc_id: string;
  chunk_id?: string;
  quote_text: string;
  claimed_start_char?: number;
  claimed_end_char?: number;
}

export type QuoteRejectionReason =
  | "INVALID_DOC_REFERENCE"
  | "QUOTE_TOO_SHORT"
  | "QUOTE_NOT_FOUND"
  | "AMBIGUOUS_MULTIPLE_OCCURRENCES"
  | "INVALID_CLAIMED_OFFSETS";

export interface ValidatedEvidence {
  doc_id: string;
  doc_title: string;
  quote_text: string;
  start_char: number;
  end_char: number;
  page_number: number | null;
  page_end_number: number | null;
  match_type: "EXACT" | "NORMALIZED";
  quote_verified: true;
}

export interface RejectedQuote {
  doc_id: string;
  quote_text: string;
  reason: QuoteRejectionReason;
  quote_verified: false;
}

export interface ModelContributions {
  stage1_proposal: string;
  stage2_challenge: string;
  deterministic_status: string;
}

export interface VerifiedClaim {
  claim_id: string;
  text: string;
  verdict: ClaimVerdict;
  original_llm_verdict: ClaimVerdict;
  downgraded: boolean;
  downgrade_reason: string | null;
  rationale: string;
  missing_evidence_note: string | null;
  what_would_change_conclusion: string | null;
  supporting_evidence: ValidatedEvidence[];
  counter_evidence: ValidatedEvidence[];
  evidence: ValidatedEvidence[];
  rejected_quotes: RejectedQuote[];
  model_contributions?: ModelContributions;
}

export interface ContradictionSide {
  doc_id: string;
  doc_title: string;
  quote_text: string;
  start_char: number;
  end_char: number;
  page_number: number | null;
  summary: string;
}

export interface VerifiedContradiction {
  contradiction_id: string;
  topic: string;
  side_a: ContradictionSide;
  side_b: ContradictionSide;
  explanation: string;
}

export interface ResolvedPrecedence {
  precedence_id: string;
  topic: string;
  controlling_doc_title: string;
  explanation: string;
  evidence: ValidatedEvidence[];
}

export interface AuditResult {
  audit_id: string;
  question: string;
  run_mode: "LIVE" | "MOCKED" | "SNAPSHOT";
  verification_status: "COMPLETE" | "DEGRADED";
  executive_finding: string;
  answer_markdown: string;
  claims: VerifiedClaim[];
  contradictions: VerifiedContradiction[];
  resolved_precedences?: ResolvedPrecedence[];
  unresolved_questions: string[];
  retrieval_limitations: string[];
  telemetry: {
    generator: {
      model: string;
      latency_ms: number;
      fallback_used: boolean;
    };
    verifier: {
      model: string;
      latency_ms: number;
      fallback_used: boolean;
    };
    deterministic_checks: {
      total_quotes_proposed: number;
      verified_quotes: number;
      rejected_quotes: number;
      downgraded_claims: number;
      suppressed_contradictions: number;
    };
  };
}
