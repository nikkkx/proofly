import { NextResponse } from "next/server";
import { formatAuditAsJson, formatAuditAsMarkdown } from "@/lib/proofly/export";
import type { AuditResult } from "@/lib/proofly/types";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      format?: "md" | "json";
      audit?: AuditResult;
    };

    if (
      !body.audit ||
      typeof body.audit.audit_id !== "string" ||
      !Array.isArray(body.audit.claims) ||
      !Array.isArray(body.audit.contradictions)
    ) {
      return NextResponse.json(
        {
          error: {
            code: "INVALID_EXPORT_PAYLOAD",
            message: "Request body must include a valid AuditResult object.",
          },
        },
        { status: 400 }
      );
    }

    const format = body.format === "json" ? "json" : "md";
    const safeId = body.audit.audit_id.replace(/[^a-zA-Z0-9_-]/g, "");

    if (format === "json") {
      const jsonStr = formatAuditAsJson(body.audit);
      return new Response(jsonStr, {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": `attachment; filename="proofly-audit-${safeId}.json"`,
        },
      });
    }

    const mdStr = formatAuditAsMarkdown(body.audit);
    return new Response(mdStr, {
      status: 200,
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": `attachment; filename="proofly-audit-${safeId}.md"`,
      },
    });
  } catch {
    return NextResponse.json(
      {
        error: {
          code: "INVALID_JSON",
          message: "Malformed JSON request body.",
        },
      },
      { status: 400 }
    );
  }
}
