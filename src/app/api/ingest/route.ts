import { NextResponse } from "next/server";
import {
  detectFormatFromFilename,
  IngestError,
  ingestDocument,
} from "@/lib/proofly/ingest";
import type { SourceFormat } from "@/lib/proofly/types";

export async function POST(req: Request) {
  try {
    const contentType = req.headers.get("content-type") ?? "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file");
      const titleInput = formData.get("title");
      const existingRaw = formData.get("existing_docs");

      let existingDocs: Array<{ char_count: number }> = [];
      if (typeof existingRaw === "string" && existingRaw.trim()) {
        try {
          const parsed = JSON.parse(existingRaw);
          if (Array.isArray(parsed)) {
            existingDocs = parsed.filter(
              (d): d is { char_count: number } =>
                typeof d === "object" &&
                d !== null &&
                typeof (d as { char_count?: unknown }).char_count === "number"
            );
          }
        } catch {
          // Ignore malformed existing_docs hint
        }
      }

      if (!(file instanceof File)) {
        return NextResponse.json(
          {
            error: {
              code: "INVALID_REQUEST",
              message: "Missing file in multipart form-data.",
            },
          },
          { status: 400 }
        );
      }

      const detected = detectFormatFromFilename(file.name);
      if (!detected) {
        return NextResponse.json(
          {
            error: {
              code: "UNSUPPORTED_FORMAT",
              message: `Unsupported file type for "${file.name}". Only .txt, .md, and text-based .pdf are supported.`,
            },
          },
          { status: 422 }
        );
      }

      const bytes = new Uint8Array(await file.arrayBuffer());
      const doc = await ingestDocument({
        title: typeof titleInput === "string" && titleInput.trim() ? titleInput : file.name,
        format: detected,
        fileBytes: bytes,
        existingDocs,
      });

      return NextResponse.json(doc, { status: 200 });
    }

    const body = (await req.json()) as {
      title?: string;
      format?: SourceFormat;
      raw_text?: string;
      existing_docs?: Array<{ char_count: number }>;
    };

    const format: SourceFormat = body.format ?? "paste";
    if (format === "pdf") {
      return NextResponse.json(
        {
          error: {
            code: "UNSUPPORTED_FORMAT",
            message: "PDF files must be uploaded as multipart/form-data.",
          },
        },
        { status: 422 }
      );
    }

    const doc = await ingestDocument({
      title: body.title ?? "Pasted Source",
      format,
      rawText: body.raw_text ?? "",
      existingDocs: body.existing_docs ?? [],
    });

    return NextResponse.json(doc, { status: 200 });
  } catch (err) {
    if (err instanceof IngestError) {
      const status =
        err.code === "FILE_TOO_LARGE"
          ? 413
          : err.code === "CORPUS_LIMIT_EXCEEDED"
            ? 400
            : 422;
      return NextResponse.json(
        { error: { code: err.code, message: err.message } },
        { status }
      );
    }

    return NextResponse.json(
      {
        error: {
          code: "INGEST_FAILED",
          message: err instanceof Error ? err.message : "Failed to ingest source.",
        },
      },
      { status: 500 }
    );
  }
}
