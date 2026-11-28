import { describe, expect, it } from "vitest";
import { retrieveMultiDocBM25 } from "./bm25";
import { ingestDocument } from "./ingest";

describe("retrieveMultiDocBM25", () => {
  it("retrieves across all documents without letting a long doc crowd out a short contradicting doc", async () => {
    const longFiller =
      "Standard commercial terms and general payment invoicing schedules apply. ".repeat(
        80
      );
    const doc1 = await ingestDocument({
      title: "Master Services Agreement",
      format: "txt",
      rawText: `${longFiller}\nSection 8.2: Vendor must notify Customer of any data breach within 72 hours.`,
    });
    const doc2 = await ingestDocument({
      title: "Security Addendum",
      format: "txt",
      rawText:
        "Section 4.1: Vendor must notify Customer of any data breach within 24 hours.",
    });

    const res = retrieveMultiDocBM25(
      "What is the data breach notification timeline?",
      [doc1, doc2]
    );

    expect(res.docs_covered).toContain(doc1.doc_id);
    expect(res.docs_covered).toContain(doc2.doc_id);

    const chunkIds = res.chunks.map((c) => c.chunk.chunk_id);
    expect(new Set(chunkIds).size).toBe(chunkIds.length); // no duplicates
    expect(res.limitations.length).toBeGreaterThan(0);
    expect(
      res.chunks.some((c) => c.chunk.text.includes("24 hours"))
    ).toBe(true);
  });
});
