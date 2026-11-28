import { describe, expect, it } from "vitest";
import { IngestError, ingestDocument } from "./ingest";

/**
 * Builds a minimal valid multi-page text-based PDF byte buffer without external binaries.
 */
function buildMinimalPdf(pagesText: string[]): Uint8Array {
  const objects: string[] = [];
  // 1: Catalog, 2: Pages, 3: Font
  const pageObjIds: number[] = [];
  let nextId = 4;
  for (let i = 0; i < pagesText.length; i++) {
    pageObjIds.push(nextId++);
    nextId++; // content stream id
  }

  objects.push("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
  objects.push(
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pagesText.length} >>\nendobj\n`
  );
  objects.push(
    "3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n"
  );

  for (let i = 0; i < pagesText.length; i++) {
    const pageId = pageObjIds[i];
    const contentId = pageId + 1;
    const escaped = pagesText[i]
      .replace(/\\/g, "\\\\")
      .replace(/\(/g, "\\(")
      .replace(/\)/g, "\\)");
    const stream = `BT\n/F1 12 Tf\n72 720 Td\n(${escaped}) Tj\nET\n`;

    objects.push(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`
    );
    objects.push(
      `${contentId} 0 obj\n<< /Length ${Buffer.byteLength(stream, "utf8")} >>\nstream\n${stream}endstream\nendobj\n`
    );
  }

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += obj;
  }

  const xrefStart = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

  return new Uint8Array(Buffer.from(pdf, "utf8"));
}

describe("ingestDocument", () => {
  it("ingests TXT/MD and preserves exact chunk offsets", async () => {
    const raw = "# Policy\r\n\r\n" + "Clause A applies to all vendors. ".repeat(60);
    const doc = await ingestDocument({
      title: "policy.md",
      format: "md",
      rawText: raw,
    });

    expect(doc.doc_id).toMatch(/^doc_[a-f0-9]{10}$/);
    expect(doc.chunks.length).toBeGreaterThan(1);
    for (const chunk of doc.chunks) {
      expect(doc.normalized_text.slice(chunk.start_char, chunk.end_char)).toBe(
        chunk.text
      );
    }
  });

  it("enforces max documents, per-doc chars, and total corpus chars", async () => {
    await expect(
      ingestDocument({
        title: "doc6.txt",
        format: "txt",
        rawText: "Valid text",
        existingDocs: [
          { char_count: 10 },
          { char_count: 10 },
          { char_count: 10 },
          { char_count: 10 },
          { char_count: 10 },
        ],
      })
    ).rejects.toMatchObject({ code: "CORPUS_LIMIT_EXCEEDED" });

    await expect(
      ingestDocument({
        title: "huge.txt",
        format: "txt",
        rawText: "a".repeat(40_001),
      })
    ).rejects.toMatchObject({ code: "DOC_TOO_LONG" });

    await expect(
      ingestDocument({
        title: "overflow.txt",
        format: "txt",
        rawText: "a".repeat(25_000),
        existingDocs: [{ char_count: 80_000 }],
      })
    ).rejects.toMatchObject({ code: "CORPUS_LIMIT_EXCEEDED" });
  });

  it("extracts text-based multi-page PDF and tracks page boundaries", async () => {
    const pdfBytes = buildMinimalPdf([
      "Master Services Agreement Page One: Data breach notification must occur within 72 hours of discovery.",
      "Security Addendum Page Two: Vendor shall notify Customer within 24 hours of any confirmed breach.",
    ]);

    const doc = await ingestDocument({
      title: "contract.pdf",
      format: "pdf",
      fileBytes: pdfBytes,
    });

    expect(doc.page_count).toBe(2);
    expect(doc.page_ranges).toHaveLength(2);
    expect(doc.normalized_text).toContain("72 hours");
    expect(doc.normalized_text).toContain("24 hours");
    expect(doc.chunks[0]?.page_number).toBe(1);
    expect(doc.chunks[0]?.page_end_number).toBe(2);
  });

  it("rejects scanned/empty PDFs safely", async () => {
    const emptyPdf = buildMinimalPdf(["Hi"]);
    await expect(
      ingestDocument({
        title: "scanned.pdf",
        format: "pdf",
        fileBytes: emptyPdf,
      })
    ).rejects.toBeInstanceOf(IngestError);
  });
});
