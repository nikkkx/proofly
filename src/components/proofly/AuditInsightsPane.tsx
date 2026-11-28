"use client";

import React from "react";
import { AlertOctagon, Cpu, Info, ShieldAlert } from "lucide-react";
import type { AuditResult } from "@/lib/proofly/types";
import type { PassageHighlight } from "./SourcesPane";

interface AuditInsightsPaneProps {
  auditResult: AuditResult | null;
  onJumpToEvidence: (highlight: PassageHighlight) => void;
}

export function AuditInsightsPane({
  auditResult,
  onJumpToEvidence,
}: AuditInsightsPaneProps) {
  const contradictions = auditResult?.contradictions ?? [];
  const telemetry = auditResult?.telemetry;
  const limitations = auditResult?.retrieval_limitations ?? [];

  return (
    <aside
      aria-label="Audit Insights Pane"
      className="flex h-full flex-col bg-[#080b13]"
    >
      <div className="border-b border-slate-800/80 px-3 py-2.5">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
          Audit Insights &amp; Contradictions
        </h2>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-3">
        {/* Contradiction Cards */}
        <div>
          <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-rose-300">
            <AlertOctagon className="h-3.5 w-3.5" />
            Contradictions ({contradictions.length})
          </h3>

          {contradictions.length === 0 ? (
            <div className="rounded border border-slate-800 bg-[#0b0f19] p-3 text-xs text-slate-500">
              {auditResult
                ? "No deterministically verified cross-source contradictions detected."
                : "Run an audit or load a demo scenario to inspect cross-source contradictions."}
            </div>
          ) : (
            <div className="space-y-2.5">
              {contradictions.map((con) => (
                <div
                  key={con.contradiction_id}
                  className="rounded border border-rose-500/35 bg-rose-500/5 p-3"
                >
                  <div className="text-xs font-semibold text-rose-200">
                    {con.topic}
                  </div>
                  <p className="mt-1 text-xs text-slate-300">{con.explanation}</p>

                  <div className="mt-2.5 grid gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onJumpToEvidence({
                          doc_id: con.side_a.doc_id,
                          start_char: con.side_a.start_char,
                          end_char: con.side_a.end_char,
                        })
                      }
                      className="rounded border border-slate-800 bg-[#0b0f19] p-2 text-left hover:border-blue-500/50"
                    >
                      <div className="flex items-center justify-between text-[11px] font-medium text-blue-300">
                        <span>Side A: {con.side_a.doc_title}</span>
                        <span className="font-mono text-[10px] text-slate-500">
                          {con.side_a.start_char}..{con.side_a.end_char}
                        </span>
                      </div>
                      <p className="mt-1 font-mono text-[11px] text-slate-300">
                        &ldquo;{con.side_a.quote_text}&rdquo;
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onJumpToEvidence({
                          doc_id: con.side_b.doc_id,
                          start_char: con.side_b.start_char,
                          end_char: con.side_b.end_char,
                        })
                      }
                      className="rounded border border-slate-800 bg-[#0b0f19] p-2 text-left hover:border-blue-500/50"
                    >
                      <div className="flex items-center justify-between text-[11px] font-medium text-blue-300">
                        <span>Side B: {con.side_b.doc_title}</span>
                        <span className="font-mono text-[10px] text-slate-500">
                          {con.side_b.start_char}..{con.side_b.end_char}
                        </span>
                      </div>
                      <p className="mt-1 font-mono text-[11px] text-slate-300">
                        &ldquo;{con.side_b.quote_text}&rdquo;
                      </p>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* UnoRouter Model Provenance */}
        {telemetry && (
          <div className="rounded border border-slate-800 bg-[#0b0f19] p-3">
            <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-300">
              <Cpu className="h-3.5 w-3.5 text-blue-400" />
              UnoRouter Model Provenance
            </h3>
            <dl className="space-y-1.5 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Generator:</dt>
                <dd className="font-mono text-slate-200">
                  {telemetry.generator.model} ({telemetry.generator.latency_ms}ms)
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Verifier:</dt>
                <dd className="font-mono text-slate-200">
                  {telemetry.verifier.model} ({telemetry.verifier.latency_ms}ms)
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Fallback Triggered:</dt>
                <dd className="font-mono text-slate-300">
                  {telemetry.generator.fallback_used ||
                  telemetry.verifier.fallback_used
                    ? "Yes"
                    : "No"}
                </dd>
              </div>
            </dl>
          </div>
        )}

        {/* Deterministic Validation Statistics */}
        {telemetry && (
          <div className="rounded border border-slate-800 bg-[#0b0f19] p-3">
            <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-300">
              <ShieldAlert className="h-3.5 w-3.5 text-emerald-400" />
              Deterministic Quote Guardrail
            </h3>
            <dl className="space-y-1.5 text-xs">
              <div className="flex justify-between">
                <dt className="text-slate-500">Quotes Verified:</dt>
                <dd className="font-mono text-emerald-300">
                  {telemetry.deterministic_checks.verified_quotes} /{" "}
                  {telemetry.deterministic_checks.total_quotes_proposed}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Ungrounded Quotes Rejected:</dt>
                <dd className="font-mono text-slate-200">
                  {telemetry.deterministic_checks.rejected_quotes}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Claims Downgraded:</dt>
                <dd className="font-mono text-slate-200">
                  {telemetry.deterministic_checks.downgraded_claims}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Contradictions Suppressed:</dt>
                <dd className="font-mono text-slate-200">
                  {telemetry.deterministic_checks.suppressed_contradictions}
                </dd>
              </div>
            </dl>
          </div>
        )}

        {/* Retrieval Limitations */}
        {limitations.length > 0 && (
          <div className="rounded border border-slate-800 bg-[#0b0f19] p-3">
            <h3 className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
              <Info className="h-3.5 w-3.5" />
              Audit &amp; Retrieval Notes
            </h3>
            <ul className="list-disc space-y-1 pl-4 text-[11px] text-slate-400">
              {limitations.map((lim, i) => (
                <li key={i}>{lim}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Honest Uncertainty Footer */}
      <footer className="border-t border-slate-800/80 bg-[#07090f] px-3 py-2 text-[11px] text-slate-500">
        PROOFLY audits claims against your supplied documents using cross-model
        verification and deterministic quote checks. Two models agreeing reduces
        single-model bias but does not guarantee real-world truth.
      </footer>
    </aside>
  );
}
