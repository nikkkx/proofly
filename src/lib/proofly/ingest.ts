import crypto from "node:crypto";
import { extractText, getDocumentProxy } from "unpdf";
import { CORPUS_LIMITS } from "./limits.ts";
import type {
  DocumentChunk,
  PageRange,
  SourceDocument,
  SourceFormat,
} from "./types.ts";

export type IngestErrorCode =
  | "UNSUPPORTED_FORMAT"
  | "FILE_TOO_LARGE"
  | "EMPTY_DOCUMENT"
  | "DOC_TOO_LONG"
  | "CORPUS_LIMIT_EXCEEDED"
  | "SCANNED_PDF_UNSUPPORTED"
  | "MALFORMED_FILE";

export class IngestError extends Error {
  public readonly code: IngestErrorCode;

  constructor(code: IngestErrorCode, message: string) {
    super(message);
    this.name = "IngestError";
    this.code = code;
  }
}

export function normalizeDocumentText(raw: string): string {
  return raw
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim();
}

export function resolvePageSpan(
  pageRanges: PageRange[],
  startChar: number,
  endChar: number
): { page_number: number | null; page_end_number: number | null } {
  if (pageRanges.length === 0) {
    return { page_number: null, page_end_number: null };
  }

  let firstPage: number | null = null;
  let lastPage: number | null = null;

  for (const pr of pageRanges) {
    const overlaps = startChar < pr.end_char && endChar > pr.start_char;
    if (overlaps) {
      if (firstPage === null) firstPage = pr.page_number;
      lastPage = pr.page_number;
    }
  }

  return { page_number: firstPage, page_end_number: lastPage };
}

export function chunkNormalizedText(params: {
  docId: string;
  docTitle: string;
  text: string;
  pageRanges: PageRange[];
  chunkSize?: number;
  overlap?: number;
}): DocumentChunk[] {
  const chunkSize = params.chunkSize ?? CORPUS_LIMITS.CHUNK_SIZE_CHARS;
  const overlap = params.overlap ?? CORPUS_LIMITS.CHUNK_OVERLAP_CHARS;
  const text = params.text;

  if (!text) return [];

  const chunks: DocumentChunk[] = [];
  let cursor = 0;
  let index = 0;

  while (cursor < text.length) {
    let end = Math.min(cursor + chunkSize, text.length);

    // Snap end to nearest whitespace backward (within last 150 chars) to avoid mid-word splits
    if (end < text.length) {
      const searchStart = Math.max(cursor + Math.floor(chunkSize * 0.7), cursor);
      const lastSpace = text.lastIndexOf(" ", end);
      const lastNewline = text.lastIndexOf("\n", end);
      const snapPoint = Math.max(lastSpace, lastNewline);
      if (snapPoint > searchStart) {
        end = snapPoint;
      }
    }

    const slice = text.slice(cursor, end);
    if (slice.trim().length > 0) {
      const { page_number, page_end_number } = resolvePageSpan(
        params.pageRanges,
        cursor,
        end
      );
      chunks.push({
        chunk_id: `${params.docId}_c${index}`,
        doc_id: params.docId,
        doc_title: params.docTitle,
        chunk_index: index,
        start_char: cursor,
        end_char: end,
        page_number,
        page_end_number,
        text: slice,
      });
      index++;
    }

    if (end >= text.length) break;
    const nextCursor = Math.max(cursor + 1, end - overlap);
    cursor = nextCursor;
  }

  return chunks;
}

export function detectFormatFromFilename(filename: string): SourceFormat | null {
  const lower = filename.toLowerCase().trim();
  if (lower.endsWith(".txt")) return "txt";
  if (lower.endsWith(".md") || lower.endsWith(".markdown")) return "md";
  if (lower.endsWith(".pdf")) return "pdf";
  return null;
}

export async function extractPdfPages(bytes: Uint8Array): Promise<{
  pages: string[];
  pageCount: number;
}> {
  try {
    const pdf = await getDocumentProxy(bytes);
    const { totalPages, text } = await extractText(pdf, { mergePages: false });
    const pages = Array.isArray(text) ? text : [String(text ?? "")];
    return {
      pages: pages.map((p) => normalizeDocumentText(p)),
      pageCount: totalPages || pages.length,
    };
  } catch (err) {
    throw new IngestError(
      "MALFORMED_FILE",
      `Unable to parse PDF file: ${err instanceof Error ? err.message : "corrupt or encrypted PDF"}`
    );
  }
}

export async function ingestDocument(params: {
  title: string;
  format: SourceFormat;
  rawText?: string;
  fileBytes?: Uint8Array;
  existingDocs?: Pick<SourceDocument, "char_count">[];
}): Promise<SourceDocument> {
  const existingDocs = params.existingDocs ?? [];
  if (existingDocs.length >= CORPUS_LIMITS.MAX_DOCUMENTS) {
    throw new IngestError(
      "CORPUS_LIMIT_EXCEEDED",
      `Maximum ${CORPUS_LIMITS.MAX_DOCUMENTS} documents allowed per audit.`
    );
  }

  const title = params.title.trim() || "Untitled Source";
  let normalizedText = "";
  let pageCount: number | null = null;
  const pageRanges: PageRange[] = [];

  if (params.format === "pdf") {
    if (!params.fileBytes || params.fileBytes.byteLength === 0) {
      throw new IngestError("EMPTY_DOCUMENT", "PDF file is empty.");
    }
    if (params.fileBytes.byteLength > CORPUS_LIMITS.MAX_FILE_BYTES) {
      throw new IngestError(
        "FILE_TOO_LARGE",
        `File exceeds ${CORPUS_LIMITS.MAX_FILE_BYTES / (1024 * 1024)} MB limit.`
      );
    }

    const { pages, pageCount: totalPages } = await extractPdfPages(params.fileBytes);
    pageCount = totalPages;

    const totalChars = pages.reduce((sum, p) => sum + p.length, 0);
    const avgCharsPerPage = totalPages > 0 ? totalChars / totalPages : 0;
    if (totalChars === 0 || avgCharsPerPage < CORPUS_LIMITS.MIN_PDF_CHARS_PER_PAGE) {
      throw new IngestError(
        "SCANNED_PDF_UNSUPPORTED",
        `This PDF appears to be scanned or image-only (< ${CORPUS_LIMITS.MIN_PDF_CHARS_PER_PAGE} chars/page). Please paste text or upload a text-based PDF/Markdown.`
      );
    }

    const parts: string[] = [];
    let offset = 0;
    for (let i = 0; i < pages.length; i++) {
      const pageText = pages[i];
      if (i > 0) {
        parts.push("\n\n");
        offset += 2;
      }
      const start = offset;
      parts.push(pageText);
      offset += pageText.length;
      pageRanges.push({
        page_number: i + 1,
        start_char: start,
        end_char: offset,
      });
    }
    normalizedText = parts.join("");
  } else {
    if (params.fileBytes) {
      if (params.fileBytes.byteLength > CORPUS_LIMITS.MAX_FILE_BYTES) {
        throw new IngestError(
          "FILE_TOO_LARGE",
          `File exceeds ${CORPUS_LIMITS.MAX_FILE_BYTES / (1024 * 1024)} MB limit.`
        );
      }
      normalizedText = normalizeDocumentText(
        new TextDecoder("utf-8", { fatal: false }).decode(params.fileBytes)
      );
    } else {
      const byteLen = Buffer.byteLength(params.rawText ?? "", "utf8");
      if (byteLen > CORPUS_LIMITS.MAX_FILE_BYTES) {
        throw new IngestError(
          "FILE_TOO_LARGE",
          `Text exceeds ${CORPUS_LIMITS.MAX_FILE_BYTES / (1024 * 1024)} MB limit.`
        );
      }
      normalizedText = normalizeDocumentText(params.rawText ?? "");
    }
  }

  if (normalizedText.length === 0) {
    throw new IngestError("EMPTY_DOCUMENT", `Source "${title}" contains no readable text.`);
  }

  if (normalizedText.length > CORPUS_LIMITS.MAX_DOC_CHARS) {
    throw new IngestError(
      "DOC_TOO_LONG",
      `Source "${title}" has ${normalizedText.length} chars, exceeding the ${CORPUS_LIMITS.MAX_DOC_CHARS} char per-document limit.`
    );
  }

  const existingTotal = existingDocs.reduce((s, d) => s + d.char_count, 0);
  if (existingTotal + normalizedText.length > CORPUS_LIMITS.MAX_TOTAL_CHARS) {
    throw new IngestError(
      "CORPUS_LIMIT_EXCEEDED",
      `Total corpus size would exceed ${CORPUS_LIMITS.MAX_TOTAL_CHARS} characters.`
    );
  }

  const sha256 = crypto
    .createHash("sha256")
    .update(normalizedText, "utf8")
    .digest("hex");
  const docId = `doc_${sha256.slice(0, 10)}`;

  const chunks = chunkNormalizedText({
    docId,
    docTitle: title,
    text: normalizedText,
    pageRanges,
  });

  return {
    doc_id: docId,
    title,
    format: params.format,
    sha256,
    char_count: normalizedText.length,
    page_count: pageCount,
    page_ranges: pageRanges,
    normalized_text: normalizedText,
    chunks,
  };
}
