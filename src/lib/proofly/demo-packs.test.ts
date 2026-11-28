import { describe, expect, it } from "vitest";
import { POST as exportPost } from "@/app/api/export/route";
import { getDemoPacks } from "./demo-packs";
import { formatAuditAsJson, formatAuditAsMarkdown } from "./export";

describe("Demo Packs & Export", () => {
  it("loads all 3 demo packs with deterministically verified quotes and PRECOMPUTED DEMO labeling", async () => {
    const packs = await getDemoPacks();
    expect(packs).toHaveLength(3);
    expect(packs.map((p) => p.id)).toEqual([
      "saas-contract-sla",
      "research-brief-conflict",
      "rfc-vs-runbook",
    ]);

    for (const pack of packs) {
      const snap = pack.precomputed_snapshot;
      expect(snap.run_mode).toBe("SNAPSHOT");
      expect(snap.snapshot_label).toBe("PRECOMPUTED DEMO");
      expect(snap.is_precomputed_demo).toBe(true);
      expect(snap.contradictions.length).toBeGreaterThan(0);

      const docsById = new Map(pack.sources.map((s) => [s.doc_id, s]));
      for (const claim of snap.claims) {
        for (const ev of claim.evidence) {
          expect(ev.quote_verified).toBe(true);
          const doc = docsById.get(ev.doc_id);
          expect(doc).toBeDefined();
          expect(doc?.normalized_text.slice(ev.start_char, ev.end_char)).toBe(
            ev.quote_text
          );
        }
      }
    }
  });

  it("exports Markdown and JSON preserving verdicts, offsets, limitations, and snapshot vs live distinction", async () => {
    const packs = await getDemoPacks();
    const snap = packs[0]!.precomputed_snapshot;

    const md = formatAuditAsMarkdown(snap);
    expect(md).toContain("PRECOMPUTED DEMO (SNAPSHOT — NOT LIVE)");
    expect(md).toContain("[CONTRADICTED]");
    expect(md).toContain("Data Breach Notification Timeline");
    expect(md).toContain("Epistemic Limitation");

    // Verify downgraded claims export clearly
    const downgradedSnap = {
      ...snap,
      claims: [
        {
          ...snap.claims[0]!,
          verdict: "UNVERIFIED" as const,
          original_llm_verdict: "SUPPORTED" as const,
          downgraded: true,
          downgrade_reason: "Quote failed deterministic check.",
          evidence: [],
        },
      ],
    };
    const downgradedMd = formatAuditAsMarkdown(downgradedSnap);
    expect(downgradedMd).toContain("Deterministic Guardrail Downgrade");
    expect(downgradedMd).toContain("SUPPORTED -> UNVERIFIED");

    const jsonStr = formatAuditAsJson(snap);
    const parsed = JSON.parse(jsonStr) as {
      is_precomputed_demo: boolean;
      run_mode: string;
    };
    expect(parsed.is_precomputed_demo).toBe(true);
    expect(parsed.run_mode).toBe("SNAPSHOT");

    const res = await exportPost(
      new Request("http://localhost/api/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ format: "md", audit: snap }),
      })
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toContain("text/markdown");
  });
});
