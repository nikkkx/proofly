import { resolvePageSpan } from "./ingest.ts";
import { CORPUS_LIMITS } from "./limits.ts";
import type {
  CandidateQuote,
  ClaimVerdict,
  DocumentChunk,
  RejectedQuote,
  SourceDocument,
  ValidatedEvidence,
} from "./types.ts";

interface NormalizedMap {
  normalized: string;
  normToOrigStart: number[];
  normToOrigEnd: number[];
}

function normalizeCharUnit(ch: string): string {
  if (ch === "\u00AD") return "";
  if (ch === "\u201C" || ch === "\u201D" || ch === "\u201E" || ch === "\u201F") return '"';
  if (ch === "\u2018" || ch === "\u2019" || ch === "\u201A" || ch === "\u201B") return "'";
  if (ch === "\u2014" || ch === "\u2013" || ch === "\u2212") return "-";
  return ch.normalize("NFKC").toLowerCase();
}

export function buildNormalizedMap(original: string): NormalizedMap {
  const chars: string[] = [];
  const normToOrigStart: number[] = [];
  const normToOrigEnd: number[] = [];
  let lastWasSpace = true; // trims leading whitespace

  for (let i = 0; i < original.length; i++) {
    const code = original.charCodeAt(i);
    const isHighSurrogate = code >= 0xd800 && code <= 0xdbff && i + 1 < original.length;
    const unit = isHighSurrogate ? original.slice(i, i + 2) : original[i];
    const unitEnd = isHighSurrogate ? i + 2 : i + 1;

    if (/\s/.test(unit)) {
      if (!lastWasSpace) {
        chars.push(" ");
        normToOrigStart.push(i);
        normToOrigEnd.push(unitEnd);
        lastWasSpace = true;
      }
    } else {
      const norm = normalizeCharUnit(unit);
      for (let j = 0; j < norm.length; j++) {
        chars.push(norm[j]);
        normToOrigStart.push(i);
        normToOrigEnd.push(unitEnd);
        lastWasSpace = false;
      }
    }

    if (isHighSurrogate) i++;
  }

  // Trim trailing space
  if (chars.length > 0 && chars[chars.length - 1] === " ") {
    chars.pop();
    normToOrigStart.pop();
    normToOrigEnd.pop();
  }

  return {
    normalized: chars.join(""),
    normToOrigStart,
    normToOrigEnd,
  };
}

export function normalizeQuoteOnly(quote: string): string {
  return buildNormalizedMap(quote).normalized;
}

function findAllOccurrences(haystack: string, needle: string): number[] {
  if (!needle) return [];
  const indices: number[] = [];
  let pos = 0;
  while (pos <= haystack.length - needle.length) {
    const idx = haystack.indexOf(needle, pos);
    if (idx === -1) break;
    indices.push(idx);
    pos = idx + Math.max(1, needle.length);
  }
  return indices;
}

export type QuoteValidationOutcome =
  | { ok: true; evidence: ValidatedEvidence }
  | { ok: false; rejected: RejectedQuote };

export function validateCandidateQuote(
  candidate: CandidateQuote,
  docsById: Map<string, SourceDocument>,
  chunksById?: Map<string, DocumentChunk>
): QuoteValidationOutcome {
  const doc = docsById.get(candidate.doc_id);
  if (!doc) {
    return {
      ok: false,
      rejected: {
        doc_id: candidate.doc_id,
        quote_text: candidate.quote_text,
        reason: "INVALID_DOC_REFERENCE",
        quote_verified: false,
      },
    };
  }

  const rawQuote = candidate.quote_text.trim();
  const nonWsLen = rawQuote.replace(/\s+/g, "").length;
  if (nonWsLen < CORPUS_LIMITS.MIN_QUOTE_CHARS) {
    return {
      ok: false,
      rejected: {
        doc_id: candidate.doc_id,
        quote_text: candidate.quote_text,
        reason: "QUOTE_TOO_SHORT",
        quote_verified: false,
      },
    };
  }

  // Reject explicitly invalid claimed offsets if provided
  if (
    candidate.claimed_start_char !== undefined ||
    candidate.claimed_end_char !== undefined
  ) {
    const s = candidate.claimed_start_char ?? -1;
    const e = candidate.claimed_end_char ?? -1;
    if (
      !Number.isInteger(s) ||
      !Number.isInteger(e) ||
      s < 0 ||
      e > doc.normalized_text.length ||
      s >= e
    ) {
      return {
        ok: false,
        rejected: {
          doc_id: candidate.doc_id,
          quote_text: candidate.quote_text,
          reason: "INVALID_CLAIMED_OFFSETS",
          quote_verified: false,
        },
      };
    }
    const sliceNorm = normalizeQuoteOnly(doc.normalized_text.slice(s, e));
    const quoteNorm = normalizeQuoteOnly(rawQuote);
    if (sliceNorm !== quoteNorm) {
      return {
        ok: false,
        rejected: {
          doc_id: candidate.doc_id,
          quote_text: candidate.quote_text,
          reason: "INVALID_CLAIMED_OFFSETS",
          quote_verified: false,
        },
      };
    }
  }

  const chunkHint = candidate.chunk_id ? chunksById?.get(candidate.chunk_id) : undefined;
  const validChunkHint =
    chunkHint && chunkHint.doc_id === doc.doc_id ? chunkHint : undefined;

  // 1. Try exact substring match(es)
  const exactStarts = findAllOccurrences(doc.normalized_text, rawQuote);
  if (exactStarts.length > 0) {
    const matches = exactStarts.map((start) => ({
      start_char: start,
      end_char: start + rawQuote.length,
    }));
    const chosen = disambiguateMatches(matches, validChunkHint);
    if (!chosen) {
      return {
        ok: false,
        rejected: {
          doc_id: candidate.doc_id,
          quote_text: candidate.quote_text,
          reason: "AMBIGUOUS_MULTIPLE_OCCURRENCES",
          quote_verified: false,
        },
      };
    }
    const pageSpan = resolvePageSpan(doc.page_ranges, chosen.start_char, chosen.end_char);
    return {
      ok: true,
      evidence: {
        doc_id: doc.doc_id,
        doc_title: doc.title,
        quote_text: doc.normalized_text.slice(chosen.start_char, chosen.end_char),
        start_char: chosen.start_char,
        end_char: chosen.end_char,
        page_number: pageSpan.page_number,
        page_end_number: pageSpan.page_end_number,
        match_type: "EXACT",
        quote_verified: true,
      },
    };
  }

  // 2. Try whitespace + Unicode normalized match with exact offset mapping
  const normDoc = buildNormalizedMap(doc.normalized_text);
  const normQuote = normalizeQuoteOnly(rawQuote);
  if (normQuote.replace(/\s+/g, "").length < CORPUS_LIMITS.MIN_QUOTE_CHARS) {
    return {
      ok: false,
      rejected: {
        doc_id: candidate.doc_id,
        quote_text: candidate.quote_text,
        reason: "QUOTE_TOO_SHORT",
        quote_verified: false,
      },
    };
  }

  const normStarts = findAllOccurrences(normDoc.normalized, normQuote);
  if (normStarts.length === 0) {
    return {
      ok: false,
      rejected: {
        doc_id: candidate.doc_id,
        quote_text: candidate.quote_text,
        reason: "QUOTE_NOT_FOUND",
        quote_verified: false,
      },
    };
  }

  const mappedMatches = normStarts.map((ns) => ({
    start_char: normDoc.normToOrigStart[ns],
    end_char: normDoc.normToOrigEnd[ns + normQuote.length - 1],
  }));

  const chosen = disambiguateMatches(mappedMatches, validChunkHint);
  if (!chosen) {
    return {
      ok: false,
      rejected: {
        doc_id: candidate.doc_id,
        quote_text: candidate.quote_text,
        reason: "AMBIGUOUS_MULTIPLE_OCCURRENCES",
        quote_verified: false,
      },
    };
  }

  const pageSpan = resolvePageSpan(doc.page_ranges, chosen.start_char, chosen.end_char);
  return {
    ok: true,
    evidence: {
      doc_id: doc.doc_id,
      doc_title: doc.title,
      quote_text: doc.normalized_text.slice(chosen.start_char, chosen.end_char),
      start_char: chosen.start_char,
      end_char: chosen.end_char,
      page_number: pageSpan.page_number,
      page_end_number: pageSpan.page_end_number,
      match_type: "NORMALIZED",
      quote_verified: true,
    },
  };
}

function disambiguateMatches(
  matches: Array<{ start_char: number; end_char: number }>,
  chunkHint?: DocumentChunk
): { start_char: number; end_char: number } | null {
  if (matches.length === 1) return matches[0];
  if (!chunkHint) return null;

  const insideChunk = matches.filter(
    (m) => m.start_char >= chunkHint.start_char && m.end_char <= chunkHint.end_char
  );
  if (insideChunk.length === 1) return insideChunk[0];
  return null;
}

export function applyDeterministicClaimGuardrail(params: {
  llmVerdict: ClaimVerdict;
  validatedEvidence: ValidatedEvidence[];
  rejectedQuotes: RejectedQuote[];
}): {
  finalVerdict: ClaimVerdict;
  downgraded: boolean;
  downgradeReason: string | null;
} {
  const { llmVerdict, validatedEvidence, rejectedQuotes } = params;

  if (llmVerdict === "VERIFICATION_UNAVAILABLE" || llmVerdict === "UNVERIFIED") {
    return {
      finalVerdict: llmVerdict,
      downgraded: false,
      downgradeReason: null,
    };
  }

  if (validatedEvidence.length === 0) {
    return {
      finalVerdict: "UNVERIFIED",
      downgraded: true,
      downgradeReason:
        rejectedQuotes.length > 0
          ? `All ${rejectedQuotes.length} proposed quote(s) failed deterministic source verification (${rejectedQuotes.map((r) => r.reason).join(", ")}).`
          : "No deterministically verified source quotes were provided.",
    };
  }

  if (llmVerdict === "CONTRADICTED") {
    const distinctDocs = new Set(validatedEvidence.map((e) => e.doc_id));
    if (validatedEvidence.length < 2 && distinctDocs.size < 2) {
      return {
        finalVerdict: "UNVERIFIED",
        downgraded: true,
        downgradeReason:
          "Contradiction verdict requires at least two deterministically verified quotes; downgraded to UNVERIFIED.",
      };
    }
  }

  return {
    finalVerdict: llmVerdict,
    downgraded: false,
    downgradeReason: null,
  };
}
