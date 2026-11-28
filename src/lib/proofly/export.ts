import type { AuditResult } from "./types.ts";

export function formatAuditAsMarkdown(audit: AuditResult): string {
  const modeLabel =
    audit.run_mode === "SNAPSHOT"
      ? "PRECOMPUTED DEMO (SNAPSHOT — NOT LIVE)"
      : audit.run_mode;

  const lines: string[] = [
    `# PROOFLY Audit Report`,
    ``,
    `- **Audit ID:** \`${audit.audit_id}\``,
    `- **Run Mode:** ${modeLabel}`,
    `- **Verification Status:** ${audit.verification_status}`,
    `- **Generator Model:** \`${audit.telemetry.generator.model}\` (${audit.telemetry.generator.latency_ms}ms, fallback=${audit.telemetry.generator.fallback_used})`,
    `- **Verifier Model:** \`${audit.telemetry.verifier.model}\` (${audit.telemetry.verifier.latency_ms}ms, fallback=${audit.telemetry.verifier.fallback_used})`,
    `- **Deterministic Quote Checks:** ${audit.telemetry.deterministic_checks.verified_quotes}/${audit.telemetry.deterministic_checks.total_quotes_proposed} verified (${audit.telemetry.deterministic_checks.rejected_quotes} rejected, ${audit.telemetry.deterministic_checks.downgraded_claims} claims downgraded, ${audit.telemetry.deterministic_checks.suppressed_contradictions} contradictions suppressed)`,
    ``,
    `> **Epistemic Limitation:** PROOFLY audits claims against the supplied documents only. Cross-model agreement reduces single-model blind spots but does not guarantee absolute real-world truth.`,
    ``,
    `## Question`,
    audit.question,
    ``,
    `## Synthesized Answer`,
    audit.answer_markdown,
    ``,
    `## Claim Verification Ledger (${audit.claims.length})`,
  ];

  for (const claim of audit.claims) {
    lines.push(``);
    lines.push(`### [${claim.verdict}] ${claim.text}`);
    if (claim.downgraded && claim.downgrade_reason) {
      lines.push(
        `- **Deterministic Guardrail Downgrade:** ${claim.original_llm_verdict} -> ${claim.verdict} (${claim.downgrade_reason})`
      );
    }
    lines.push(`- **Rationale:** ${claim.rationale}`);
    if (claim.missing_evidence_note) {
      lines.push(`- **Missing Evidence:** ${claim.missing_evidence_note}`);
    }
    if (claim.evidence.length > 0) {
      lines.push(`- **Verified Quotes:**`);
      for (const ev of claim.evidence) {
        const pageInfo = ev.page_number !== null ? `, p.${ev.page_number}` : "";
        lines.push(
          `  - \`${ev.doc_title}\` (\`${ev.doc_id}\` chars ${ev.start_char}..${ev.end_char}${pageInfo}, ${ev.match_type}): "${ev.quote_text}"`
        );
      }
    }
    if (claim.rejected_quotes.length > 0) {
      lines.push(`- **Rejected Quotes (${claim.rejected_quotes.length}):**`);
      for (const rq of claim.rejected_quotes) {
        lines.push(`  - \`${rq.doc_id}\` (${rq.reason}): "${rq.quote_text}"`);
      }
    }
  }

  lines.push(``);
  lines.push(`## Contradictions Detected (${audit.contradictions.length})`);
  if (audit.contradictions.length === 0) {
    lines.push(`No deterministically verified cross-source contradictions detected.`);
  } else {
    for (const con of audit.contradictions) {
      lines.push(``);
      lines.push(`### ${con.topic}`);
      lines.push(`- **Explanation:** ${con.explanation}`);
      lines.push(
        `- **Side A (\`${con.side_a.doc_title}\`, chars ${con.side_a.start_char}..${con.side_a.end_char}):** "${con.side_a.quote_text}" — *${con.side_a.summary}*`
      );
      lines.push(
        `- **Side B (\`${con.side_b.doc_title}\`, chars ${con.side_b.start_char}..${con.side_b.end_char}):** "${con.side_b.quote_text}" — *${con.side_b.summary}*`
      );
    }
  }

  if (audit.retrieval_limitations.length > 0) {
    lines.push(``);
    lines.push(`## Retrieval Limitations`);
    for (const lim of audit.retrieval_limitations) {
      lines.push(`- ${lim}`);
    }
  }

  return lines.join("\n") + "\n";
}

export function formatAuditAsJson(audit: AuditResult): string {
  return JSON.stringify(
    {
      exported_at: new Date().toISOString(),
      is_precomputed_demo: audit.run_mode === "SNAPSHOT",
      ...audit,
    },
    null,
    2
  );
}
