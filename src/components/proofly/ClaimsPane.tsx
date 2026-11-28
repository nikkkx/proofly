"use client";

import React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Loader2,
  Play,
  Square,
} from "lucide-react";
import type { AuditResult, ValidatedEvidence } from "@/lib/proofly/types";
import type { PassageHighlight } from "./SourcesPane";
import { InlineRichText } from "./InlineRichText";
import { VerdictBadge } from "./VerdictBadge";

interface ClaimsPaneProps {
  question: string;
  sourcesCount: number;
  isAuditing: boolean;
  activeStage: string | null;
  streamingAnswer: string | null;
  auditError: { code: string; message: string } | null;
  auditResult: AuditResult | null;
  onQuestionChange: (q: string) => void;
  onRunLiveAudit: () => void;
  onCancelAudit: () => void;
  onJumpToEvidence: (highlight: PassageHighlight) => void;
  onOpenSettings: () => void;
}

const PIPELINE_STEPS = [
  { key: "retrieving", label: "Multi-Doc Retrieval" },
  { key: "generating", label: "Generator (Model A)" },
  { key: "verifying", label: "Verifier (Model B)" },
  { key: "deterministic", label: "Quote & Offset Check" },
];

export function ClaimsPane({
  question,
  sourcesCount,
  isAuditing,
  activeStage,
  streamingAnswer,
  auditError,
  auditResult,
  onQuestionChange,
  onRunLiveAudit,
  onCancelAudit,
  onJumpToEvidence,
  onOpenSettings,
}: ClaimsPaneProps) {
  const claims = auditResult?.claims ?? [];
  const counts = {
    supported: claims.filter((c) => c.verdict === "SUPPORTED").length,
    partial: claims.filter((c) => c.verdict === "PARTIALLY_SUPPORTED").length,
    contradicted: claims.filter((c) => c.verdict === "CONTRADICTED").length,
    unverified: claims.filter(
      (c) =>
        c.verdict === "UNVERIFIED" || c.verdict === "VERIFICATION_UNAVAILABLE"
    ).length,
  };

  const displayAnswer = auditResult?.answer_markdown ?? streamingAnswer;
  const activeStepIdx = PIPELINE_STEPS.findIndex((s) => s.key === activeStage);

  function jumpToQuote(ev: ValidatedEvidence) {
    onJumpToEvidence({
      doc_id: ev.doc_id,
      start_char: ev.start_char,
      end_char: ev.end_char,
    });
  }

  return (
    <section
      aria-label="Claims and Verdicts Pane"
      className="flex h-full flex-col border-r border-slate-800/90 bg-[#07090f]"
    >
      {/* Question Input & Run Controls */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onRunLiveAudit();
        }}
        className="border-b border-slate-800/80 p-3"
      >
        <label
          htmlFor="audit-question"
          className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400"
        >
          Audit Question
        </label>
        <div className="flex gap-2">
          <input
            id="audit-question"
            type="text"
            value={question}
            onChange={(e) => onQuestionChange(e.target.value)}
            placeholder="Ask a decision-critical question across your sources..."
            className="flex-1 rounded border border-slate-700 bg-[#0b0f19] px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
          />
          {isAuditing ? (
            <button
              type="button"
              onClick={onCancelAudit}
              className="rounded border border-rose-500/50 bg-rose-500/15 px-3 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/25"
            >
              <Square className="mr-1 inline h-3 w-3" />
              Cancel
            </button>
          ) : (
            <button
              type="submit"
              disabled={!question.trim() || sourcesCount === 0}
              className="rounded bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Play className="mr-1 inline h-3 w-3" />
              Run Live Audit
            </button>
          )}
        </div>
      </form>

      {/* Scrollable Content */}
      <div className="flex-1 space-y-3 overflow-y-auto p-3">
        {/* SSE Progress Tracker */}
        {isAuditing && (
          <div
            data-testid="sse-progress"
            className="rounded border border-blue-500/30 bg-blue-500/5 p-3"
          >
            <div className="mb-2 flex items-center gap-2 text-xs font-medium text-blue-300">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Running Cross-Model Verification Pipeline...</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {PIPELINE_STEPS.map((step, idx) => {
                const done = activeStepIdx > idx;
                const current = activeStepIdx === idx;
                return (
                  <div
                    key={step.key}
                    className={`rounded border px-2 py-1 text-[11px] ${
                      current
                        ? "border-blue-500/60 bg-blue-500/15 text-blue-200"
                        : done
                          ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                          : "border-slate-800 bg-slate-900/50 text-slate-500"
                    }`}
                  >
                    {done && <CheckCircle2 className="mr-1 inline h-3 w-3" />}
                    {step.label}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Error Banner */}
        {auditError && (
          <div
            role="alert"
            className="rounded border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200"
          >
            <div className="flex items-center justify-between font-semibold">
              <span>
                <AlertTriangle className="mr-1.5 inline h-3.5 w-3.5" />
                Audit Error ({auditError.code})
              </span>
              {(auditError.code === "MISSING_KEY" ||
                auditError.code === "RATE_LIMIT" ||
                auditError.code === "AUTHENTICATION") && (
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="underline hover:text-white"
                >
                  Configure UnoRouter Key
                </button>
              )}
            </div>
            <p className="mt-1 text-rose-300/90">{auditError.message}</p>
          </div>
        )}

        {/* Degraded Verification Banner */}
        {auditResult?.verification_status === "DEGRADED" && (
          <div
            role="status"
            className="rounded border border-purple-500/40 bg-purple-500/10 p-3 text-xs text-purple-200"
          >
            <strong>Verification Degraded:</strong> The independent verifier stage
            failed or returned invalid JSON. Claims are marked{" "}
            <code className="font-mono">VERIFICATION_UNAVAILABLE</code> and are{" "}
            <strong>not</strong> verified.
          </div>
        )}

        {/* Snapshot Notice */}
        {auditResult?.run_mode === "SNAPSHOT" && (
          <div className="rounded border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-xs text-amber-200/90">
            <strong>PRECOMPUTED DEMO:</strong> Displaying a deterministically
            validated snapshot (not a live model call). Click{" "}
            <strong>Run Live Audit</strong> above to execute live UnoRouter
            inference.
          </div>
        )}

        {/* Trust Summary Bar */}
        {auditResult && (
          <div className="grid grid-cols-4 gap-2 rounded border border-slate-800 bg-[#0b0f19] p-2.5 text-center">
            <div>
              <div className="font-mono text-sm font-semibold text-emerald-300">
                {counts.supported}
              </div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                Supported
              </div>
            </div>
            <div>
              <div className="font-mono text-sm font-semibold text-amber-300">
                {counts.partial}
              </div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                Partial
              </div>
            </div>
            <div>
              <div className="font-mono text-sm font-semibold text-rose-300">
                {counts.contradicted}
              </div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                Contradicted
              </div>
            </div>
            <div>
              <div className="font-mono text-sm font-semibold text-slate-300">
                {counts.unverified}
              </div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                Unverified
              </div>
            </div>
          </div>
        )}

        {/* Answer Summary */}
        {displayAnswer && (
          <div className="rounded border border-slate-800 bg-[#0b0f19] p-3">
            <h3 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Synthesized Answer
            </h3>
            <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-200">
              <InlineRichText text={displayAnswer} />
            </p>
          </div>
        )}

        {/* Claims Ledger */}
        {claims.length > 0 && (
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Claims Ledger ({claims.length})
            </h3>
            {claims.map((claim) => (
              <article
                key={claim.claim_id}
                className="rounded border border-slate-800 bg-[#0b0f19] p-3"
              >
                <div className="mb-1.5 flex items-start justify-between gap-2">
                  <VerdictBadge verdict={claim.verdict} />
                  {claim.downgraded && (
                    <span className="rounded border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">
                      DOWNGRADED FROM {claim.original_llm_verdict}
                    </span>
                  )}
                </div>

                <p className="text-xs font-medium text-slate-100">
                  <InlineRichText text={claim.text} />
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  <InlineRichText text={claim.rationale} />
                </p>

                {claim.downgrade_reason && (
                  <p className="mt-1.5 rounded border border-amber-500/30 bg-amber-500/5 px-2 py-1 text-[11px] text-amber-200">
                    <strong>Deterministic Guardrail:</strong>{" "}
                    {claim.downgrade_reason}
                  </p>
                )}

                {claim.missing_evidence_note && (
                  <p className="mt-1.5 rounded border border-slate-700 bg-slate-900/80 px-2 py-1 text-[11px] text-slate-300">
                    <strong>Missing Evidence:</strong>{" "}
                    {claim.missing_evidence_note}
                  </p>
                )}

                {claim.evidence.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {claim.evidence.map((ev, idx) => (
                      <button
                        key={`${claim.claim_id}_ev_${idx}`}
                        type="button"
                        onClick={() => jumpToQuote(ev)}
                        className="group flex items-center gap-1 rounded border border-blue-500/30 bg-blue-500/10 px-2 py-1 text-left text-[11px] text-blue-200 hover:border-blue-400 hover:bg-blue-500/20"
                      >
                        <span className="font-medium">{ev.doc_title}</span>
                        <span className="font-mono text-[10px] text-blue-300/80">
                          [{ev.start_char}..{ev.end_char}
                          {ev.page_number !== null ? ` p.${ev.page_number}` : ""}]
                        </span>
                        <ChevronRight className="h-3 w-3 text-blue-400 transition-transform group-hover:translate-x-0.5" />
                      </button>
                    ))}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}

        {/* Empty State */}
        {!isAuditing && !auditResult && !auditError && (
          <div className="flex flex-col items-center justify-center rounded border border-dashed border-slate-800 py-12 text-center text-xs text-slate-500">
            <p className="text-slate-300">Ready to Audit</p>
            <p className="mt-1 max-w-sm text-slate-500">
              Select a Demo Scenario in the top bar for an instant walkthrough, or
              add sources on the left and click <strong>Run Live Audit</strong>.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
