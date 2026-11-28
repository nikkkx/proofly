import { describe, expect, it } from "vitest";
import { ingestDocument } from "./ingest";
import {
  applyDeterministicClaimGuardrail,
  validateCandidateQuote,
} from "./quote-validator";
import type { DocumentChunk, SourceDocument } from "./types";

function makeMaps(docs: SourceDocument[]) {
  const docsById = new Map<string, SourceDocument>(docs.map((d) => [d.doc_id, d]));
  const chunksById = new Map<string, DocumentChunk>(
    docs.flatMap((d) => d.chunks.map((c) => [c.chunk_id, c]))
  );
  return { docsById, chunksById };
}

describe("validateCandidateQuote — Deterministic Quote & Offset Validator", () => {
  it("1. validates an exact quote and preserves exact offsets", async () => {
    const doc = await ingestDocument({
      title: "MSA",
      format: "txt",
      rawText: "Preamble text. Vendor shall notify Customer within 72 hours of a breach.",
    });
    const { docsById } = makeMaps([doc]);
    const outcome = validateCandidateQuote(
      { doc_id: doc.doc_id, quote_text: "notify Customer within 72 hours" },
      docsById
    );

    expect(outcome.ok).toBe(true);
    if (outcome.ok) {
      expect(outcome.evidence.match_type).toBe("EXACT");
      expect(
        doc.normalized_text.slice(
          outcome.evidence.start_char,
          outcome.evidence.end_char
        )
      ).toBe("notify Customer within 72 hours");
    }
  });

  it("2. rejects a fabricated quote", async () => {
    const doc = await ingestDocument({
      title: "MSA",
      format: "txt",
      rawText: "Vendor shall notify Customer within 72 hours of a breach.",
    });
    const { docsById } = makeMaps([doc]);
    const outcome = validateCandidateQuote(
      { doc_id: doc.doc_id, quote_text: "Vendor is HIPAA certified since 2024" },
      docsById
    );

    expect(outcome.ok).toBe(false);
    if (!outcome.ok) {
      expect(outcome.rejected.reason).toBe("QUOTE_NOT_FOUND");
    }
  });

  it("3. validates a valid contiguous partial quote and rejects non-contiguous spliced quotes", async () => {
    const doc = await ingestDocument({
      title: "SLA",
      format: "txt",
      rawText: "Uptime is 99.9% per month excluding scheduled maintenance windows.",
    });
    const { docsById } = makeMaps([doc]);

    const validPartial = validateCandidateQuote(
      { doc_id: doc.doc_id, quote_text: "99.9% per month" },
      docsById
    );
    expect(validPartial.ok).toBe(true);

    const spliced = validateCandidateQuote(
      { doc_id: doc.doc_id, quote_text: "Uptime is 99.9% maintenance windows" },
      docsById
    );
    expect(spliced.ok).toBe(false);
  });

  it("4. rejects ambiguous repeated passages without chunk context, but disambiguates with chunk_id", async () => {
    const filler = "General compliance and operational clauses apply here. ".repeat(35);
    const repeated = "All disputes shall be resolved in Delaware.";
    const doc = await ingestDocument({
      title: "Terms",
      format: "txt",
      rawText: `${repeated}\n\n${filler}\n\n${repeated}`,
    });
    const { docsById, chunksById } = makeMaps([doc]);

    const ambiguous = validateCandidateQuote(
      { doc_id: doc.doc_id, quote_text: repeated },
      docsById,
      chunksById
    );
    expect(ambiguous.ok).toBe(false);
    if (!ambiguous.ok) {
      expect(ambiguous.rejected.reason).toBe("AMBIGUOUS_MULTIPLE_OCCURRENCES");
    }

    const lastChunk = doc.chunks[doc.chunks.length - 1];
    const disambiguated = validateCandidateQuote(
      { doc_id: doc.doc_id, chunk_id: lastChunk.chunk_id, quote_text: repeated },
      docsById,
      chunksById
    );
    expect(disambiguated.ok).toBe(true);
    if (disambiguated.ok) {
      expect(disambiguated.evidence.start_char).toBeGreaterThan(500);
    }
  });

  it("5. handles whitespace differences while preserving original offsets", async () => {
    const doc = await ingestDocument({
      title: "Spec",
      format: "txt",
      rawText: "Header.\nToken   rotation   must\n\noccur every 15 minutes.",
    });
    const { docsById } = makeMaps([doc]);
    const outcome = validateCandidateQuote(
      { doc_id: doc.doc_id, quote_text: "Token rotation must occur every 15 minutes." },
      docsById
    );

    expect(outcome.ok).toBe(true);
    if (outcome.ok) {
      expect(outcome.evidence.match_type).toBe("NORMALIZED");
      expect(
        doc.normalized_text.slice(
          outcome.evidence.start_char,
          outcome.evidence.end_char
        )
      ).toBe("Token   rotation   must\n\noccur every 15 minutes.");
    }
  });

  it("6. handles Unicode normalization differences (smart quotes, em-dash, ligatures)", async () => {
    const doc = await ingestDocument({
      title: "Legal",
      format: "txt",
      rawText: "The \u201Cﬁnal\u201D notice\u2014issued promptly\u2014is binding.",
    });
    const { docsById } = makeMaps([doc]);
    const outcome = validateCandidateQuote(
      { doc_id: doc.doc_id, quote_text: 'The "final" notice-issued promptly-is binding.' },
      docsById
    );

    expect(outcome.ok).toBe(true);
    if (outcome.ok) {
      expect(outcome.evidence.match_type).toBe("NORMALIZED");
      expect(
        doc.normalized_text.slice(
          outcome.evidence.start_char,
          outcome.evidence.end_char
        )
      ).toBe(doc.normalized_text);
    }
  });

  it("7. downgrades claims when evidence is missing or rejected", () => {
    const downgraded = applyDeterministicClaimGuardrail({
      llmVerdict: "SUPPORTED",
      validatedEvidence: [],
      rejectedQuotes: [
        {
          doc_id: "doc_1",
          quote_text: "fake quote",
          reason: "QUOTE_NOT_FOUND",
          quote_verified: false,
        },
      ],
    });

    expect(downgraded.finalVerdict).toBe("UNVERIFIED");
    expect(downgraded.downgraded).toBe(true);
  });

  it("8. rejects incorrect document references", async () => {
    const doc = await ingestDocument({
      title: "Doc1",
      format: "txt",
      rawText: "Valid clause text in document one.",
    });
    const { docsById } = makeMaps([doc]);
    const outcome = validateCandidateQuote(
      { doc_id: "doc_nonexistent", quote_text: "Valid clause text" },
      docsById
    );

    expect(outcome.ok).toBe(false);
    if (!outcome.ok) {
      expect(outcome.rejected.reason).toBe("INVALID_DOC_REFERENCE");
    }
  });

  it("9. rejects invalid or mismatched claimed offsets", async () => {
    const doc = await ingestDocument({
      title: "Doc1",
      format: "txt",
      rawText: "Vendor shall maintain SOC2 Type II compliance.",
    });
    const { docsById } = makeMaps([doc]);

    const outOfBounds = validateCandidateQuote(
      {
        doc_id: doc.doc_id,
        quote_text: "maintain SOC2 Type II",
        claimed_start_char: 0,
        claimed_end_char: 9999,
      },
      docsById
    );
    expect(outOfBounds.ok).toBe(false);
    if (!outOfBounds.ok) {
      expect(outOfBounds.rejected.reason).toBe("INVALID_CLAIMED_OFFSETS");
    }
  });

  it("10. resolves PDF page boundary cases accurately", async () => {
    const doc: SourceDocument = {
      doc_id: "doc_pdf1",
      title: "MultiPage.pdf",
      format: "pdf",
      sha256: "abc",
      char_count: 68,
      page_count: 2,
      page_ranges: [
        { page_number: 1, start_char: 0, end_char: 33 },
        { page_number: 2, start_char: 35, end_char: 68 },
      ],
      normalized_text:
        "End of page one clause continues\n\nonto page two with 24-hour notice.",
      chunks: [],
    };
    const docsById = new Map([[doc.doc_id, doc]]);
    const outcome = validateCandidateQuote(
      {
        doc_id: doc.doc_id,
        quote_text: "clause continues onto page two with 24-hour notice.",
      },
      docsById
    );

    expect(outcome.ok).toBe(true);
    if (outcome.ok) {
      expect(outcome.evidence.page_number).toBe(1);
      expect(outcome.evidence.page_end_number).toBe(2);
    }
  });
});
