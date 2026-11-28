"use client";

import React, { useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  ChevronDown,
  Cpu,
  HelpCircle,
  Info,
  Play,
  Scale,
  ShieldAlert,
  Square,
} from "lucide-react";
import type { AuditResult } from "@/lib/proofly/types";
import { ClaimInvestigationCard } from "./ClaimInvestigationCard";
import { InlineRichText } from "./InlineRichText";
import { InvestigationRail } from "./InvestigationRail";
import type { PassageHighlight } from "./SourcesPane";

interface InvestigationPaneProps {
  question: string;
  whyItMatters: string | null;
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

export function InvestigationPane({
  question,
  whyItMatters,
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
}: InvestigationPaneProps) {
  const [showTechDetails, setShowTechDetails] = useState(false);

  const claims = auditResult?.claims ?? [];
  const contradictions = auditResult?.contradictions ?? [];
  const precedences = auditResult?.resolved_precedences ?? [];
  const unresolvedQuestions = auditResult?.unresolved_questions ?? [];
  const telemetry = auditResult?.telemetry;
  const limitations = auditResult?.retrieval_limitations ?? [];

  const counts = {
    supported: claims.filter((c) => c.verdict === "SUPPORTED").length,
    partial: claims.filter((c) => c.verdict === "PARTIALLY_SUPPORTED").length,
    contradicted: claims.filter((c) => c.verdict === "CONTRADICTED").length,
    unverified: claims.filter(
      (c) =>
        c.verdict === "UNVERIFIED" || c.verdict === "VERIFICATION_UNAVAILABLE"
    ).length,
  };

  return (
    <section
      aria-label="Evidence Investigation Pane"
      className="flex h-full flex-col border-r border-slate-800/90 bg-[#07090f]"
    >
      {/* Question & Investigation Trigger */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onRunLiveAudit();
        }}
        className="border-b border-slate-800/80 bg-[#080b13] px-5 py-3.5"
      >
        {whyItMatters && (
          <p className="mb-2 text-xs text-blue-300/90">
            <strong className="font-semibold text-blue-200">
              Scenario Context:
            </strong>{" "}
            {whyItMatters}
          </p>
        )}

        <label
          htmlFor="audit-question"
          className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400"
        >
          Investigation Question
        </label>
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <input
            id="audit-question"
            type="text"
            value={question}
            onChange={(e) => onQuestionChange(e.target.value)}
            placeholder="What decision or claim do you want to investigate across these sources?"
            className="min-w-0 flex-1 rounded-md border border-slate-700/90 bg-[#0b0f19] px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
          />
          {isAuditing ? (
            <button
              type="button"
              onClick={onCancelAudit}
              className="rounded-md border border-rose-500/50 bg-rose-500/15 px-4 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/25"
            >
              <Square className="mr-1.5 inline h-3.5 w-3.5" />
              Cancel
            </button>
          ) : (
            <button
              type="submit"
              disabled={!question.trim() || sourcesCount === 0}
              className="shrink-0 rounded-md bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Play className="mr-1.5 inline h-3.5 w-3.5" />
              Run Live Investigation
            </button>
          )}
        </div>
      </form>

      {/* Scrollable Investigation Report */}
      <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
        {/* 6-Stage Evidence Investigation Rail */}
        <InvestigationRail
          isAuditing={isAuditing}
          activeStage={activeStage}
          hasResult={Boolean(auditResult)}
          isDegraded={auditResult?.verification_status === "DEGRADED"}
        />

        {/* Error Banner */}
        {auditError && (
          <div
            role="alert"
            className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200"
          >
            <div className="flex items-center justify-between font-semibold">
              <span>
                <AlertTriangle className="mr-1.5 inline h-4 w-4" />
                Investigation Error ({auditError.code})
              </span>
              {(auditError.code === "MISSING_KEY" ||
                auditError.code === "RATE_LIMIT" ||
                auditError.code === "AUTHENTICATION") && (
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="text-xs underline hover:text-white"
                >
                  Configure UnoRouter Key
                </button>
              )}
            </div>
            <p className="mt-1 text-xs text-rose-300/90">{auditError.message}</p>
          </div>
        )}

        {/* Degraded Banner */}
        {auditResult?.verification_status === "DEGRADED" && (
          <div
            role="status"
            className="rounded-lg border border-purple-500/40 bg-purple-500/10 p-4 text-xs text-purple-200"
          >
            <strong>Verification Degraded:</strong> The independent challenger
            stage failed or returned invalid JSON. Claims are marked{" "}
            <code className="font-mono">VERIFICATION_UNAVAILABLE</code> and are{" "}
            <strong>not</strong> verified.
          </div>
        )}

        {/* Precomputed Snapshot Disclosure */}
        {auditResult?.run_mode === "SNAPSHOT" && (
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 px-4 py-2.5 text-xs text-amber-200/90">
            <strong>PRECOMPUTED DEMO:</strong> Displaying a deterministically
            validated snapshot (not a live model call). Supply an UnoRouter key
            in <strong>UnoRouter Settings</strong> and click{" "}
            <strong>Run Live Investigation</strong> for fresh live inference.
          </div>
        )}

        {/* Streaming Stage 1 Answer Preview (before final conclusion) */}
        {isAuditing && streamingAnswer && !auditResult && (
          <div className="rounded-lg border border-blue-500/30 bg-[#0b0f19] p-4">
            <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-blue-300">
              Stage B Output (Awaiting Independent Challenge &amp; Validation)
            </h3>
            <p className="text-sm leading-relaxed text-slate-300">
              <InlineRichText text={streamingAnswer} />
            </p>
          </div>
        )}

        {/* Executive Finding Card */}
        {auditResult && (
          <div className="rounded-lg border border-slate-700/80 bg-[#0b0f19] p-4">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-blue-300">
                Executive Finding
              </h3>
              <span className="font-mono text-[11px] text-slate-500">
                {auditResult.telemetry.deterministic_checks.verified_quotes}/
                {auditResult.telemetry.deterministic_checks.total_quotes_proposed}{" "}
                quotes verified
              </span>
            </div>
            <p className="text-sm font-medium leading-relaxed text-slate-100">
              <InlineRichText text={auditResult.executive_finding} />
            </p>

            {/* Verdict Summary Strip */}
            <div className="mt-4 grid grid-cols-4 gap-2 border-t border-slate-800/80 pt-3 text-center">
              <div>
                <div className="font-mono text-base font-semibold text-emerald-300">
                  {counts.supported}
                </div>
                <div className="text-[11px] text-slate-400">Supported</div>
              </div>
              <div>
                <div className="font-mono text-base font-semibold text-amber-300">
                  {counts.partial}
                </div>
                <div className="text-[11px] text-slate-400">Partial</div>
              </div>
              <div>
                <div className="font-mono text-base font-semibold text-rose-300">
                  {counts.contradicted}
                </div>
                <div className="text-[11px] text-slate-400">Contradicted</div>
              </div>
              <div>
                <div className="font-mono text-base font-semibold text-slate-300">
                  {counts.unverified}
                </div>
                <div className="text-[11px] text-slate-400">Unverified</div>
              </div>
            </div>
          </div>
        )}

        {/* Unresolved Contradictions */}
        {contradictions.length > 0 && (
          <div className="space-y-2.5">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-rose-300">
              <AlertOctagon className="h-4 w-4" />
              Unresolved Contradictions ({contradictions.length})
            </h3>
            {contradictions.map((con) => (
              <div
                key={con.contradiction_id}
                className="rounded-lg border border-rose-500/35 bg-rose-500/5 p-4"
              >
                <div className="text-sm font-semibold text-rose-200">
                  {con.topic}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">
                  {con.explanation}
                </p>

                <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() =>
                      onJumpToEvidence({
                        doc_id: con.side_a.doc_id,
                        start_char: con.side_a.start_char,
                        end_char: con.side_a.end_char,
                      })
                    }
                    className="rounded-md border border-slate-800 bg-[#0b0f19] p-3 text-left transition-colors hover:border-blue-500/50"
                  >
                    <div className="flex items-center justify-between text-xs font-medium text-blue-300">
                      <span>Side A: {con.side_a.doc_title}</span>
                      <span className="font-mono text-[11px] text-slate-500">
                        {con.side_a.start_char}..{con.side_a.end_char}
                      </span>
                    </div>
                    <p className="mt-1.5 font-mono text-xs text-slate-300">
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
                    className="rounded-md border border-slate-800 bg-[#0b0f19] p-3 text-left transition-colors hover:border-blue-500/50"
                  >
                    <div className="flex items-center justify-between text-xs font-medium text-blue-300">
                      <span>Side B: {con.side_b.doc_title}</span>
                      <span className="font-mono text-[11px] text-slate-500">
                        {con.side_b.start_char}..{con.side_b.end_char}
                      </span>
                    </div>
                    <p className="mt-1.5 font-mono text-xs text-slate-300">
                      &ldquo;{con.side_b.quote_text}&rdquo;
                    </p>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Resolved Precedences */}
        {precedences.length > 0 && (
          <div className="space-y-2">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-300">
              <Scale className="h-4 w-4" />
              Resolved Precedences ({precedences.length})
            </h3>
            {precedences.map((prec) => (
              <div
                key={prec.precedence_id}
                className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3.5 text-xs text-slate-200"
              >
                <div className="font-semibold text-emerald-200">
                  {prec.topic} — Controlled by {prec.controlling_doc_title}
                </div>
                <p className="mt-1 text-slate-300">{prec.explanation}</p>
              </div>
            ))}
          </div>
        )}

        {/* Claims Investigation Ledger */}
        {claims.length > 0 && (
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Claim Investigation Ledger ({claims.length})
            </h3>
            {claims.map((claim) => (
              <ClaimInvestigationCard
                key={claim.claim_id}
                claim={claim}
                onJumpToEvidence={onJumpToEvidence}
              />
            ))}
          </div>
        )}

        {/* Unresolved Questions */}
        {unresolvedQuestions.length > 0 && (
          <div className="rounded-lg border border-slate-800 bg-[#0b0f19] p-4">
            <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-300">
              <HelpCircle className="h-4 w-4 text-blue-400" />
              Unresolved Questions ({unresolvedQuestions.length})
            </h3>
            <ul className="list-disc space-y-1 pl-4 text-xs text-slate-300">
              {unresolvedQuestions.map((uq, i) => (
                <li key={i}>{uq}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Progressive Disclosure: Technical Provenance, Guardrail Stats & Limitations */}
        {auditResult && (
          <div className="rounded-lg border border-slate-800/90 bg-[#0b0f19]">
            <button
              type="button"
              onClick={() => setShowTechDetails((prev) => !prev)}
              className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-medium text-slate-300 hover:text-white"
            >
              <span className="flex items-center gap-2">
                <Cpu className="h-4 w-4 text-blue-400" />
                Model Provenance, Deterministic Guardrail &amp; Retrieval Notes
              </span>
              <ChevronDown
                className={`h-4 w-4 transition-transform ${
                  showTechDetails ? "rotate-180" : ""
                }`}
              />
            </button>

            {showTechDetails && (
              <div className="space-y-4 border-t border-slate-800/80 p-4 text-xs">
                <div>
                  <h4 className="mb-1 font-semibold text-slate-300">
                    Synthesized Summary
                  </h4>
                  <p className="leading-relaxed text-slate-400">
                    <InlineRichText text={auditResult.answer_markdown} />
                  </p>
                </div>

                {telemetry && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <h4 className="mb-1.5 flex items-center gap-1.5 font-semibold text-slate-300">
                        <Cpu className="h-3.5 w-3.5 text-blue-400" />
                        UnoRouter Provenance
                      </h4>
                      <dl className="space-y-1 text-slate-400">
                        <div className="flex justify-between">
                          <dt>Generator:</dt>
                          <dd className="font-mono text-slate-200">
                            {telemetry.generator.model} ({telemetry.generator.latency_ms}ms)
                          </dd>
                        </div>
                        <div className="flex justify-between">
                          <dt>Verifier:</dt>
                          <dd className="font-mono text-slate-200">
                            {telemetry.verifier.model} ({telemetry.verifier.latency_ms}ms)
                          </dd>
                        </div>
                        <div className="flex justify-between">
                          <dt>Fallback Used:</dt>
                          <dd className="font-mono text-slate-200">
                            {telemetry.generator.fallback_used ||
                            telemetry.verifier.fallback_used
                              ? "Yes"
                              : "No"}
                          </dd>
                        </div>
                      </dl>
                    </div>

                    <div>
                      <h4 className="mb-1.5 flex items-center gap-1.5 font-semibold text-slate-300">
                        <ShieldAlert className="h-3.5 w-3.5 text-emerald-400" />
                        Deterministic Quote Guardrail
                      </h4>
                      <dl className="space-y-1 text-slate-400">
                        <div className="flex justify-between">
                          <dt>Quotes Verified:</dt>
                          <dd className="font-mono text-emerald-300">
                            {telemetry.deterministic_checks.verified_quotes} /{" "}
                            {telemetry.deterministic_checks.total_quotes_proposed}
                          </dd>
                        </div>
                        <div className="flex justify-between">
                          <dt>Rejected Quotes:</dt>
                          <dd className="font-mono text-slate-200">
                            {telemetry.deterministic_checks.rejected_quotes}
                          </dd>
                        </div>
                        <div className="flex justify-between">
                          <dt>Downgraded Claims:</dt>
                          <dd className="font-mono text-slate-200">
                            {telemetry.deterministic_checks.downgraded_claims}
                          </dd>
                        </div>
                      </dl>
                    </div>
                  </div>
                )}

                {limitations.length > 0 && (
                  <div>
                    <h4 className="mb-1 flex items-center gap-1.5 font-semibold text-slate-300">
                      <Info className="h-3.5 w-3.5" />
                      Audit &amp; Retrieval Limitations
                    </h4>
                    <ul className="list-disc space-y-1 pl-4 text-slate-400">
                      {limitations.map((lim, i) => (
                        <li key={i}>{lim}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Empty State */}
        {!isAuditing && !auditResult && !auditError && (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-800 py-14 text-center">
            <p className="text-sm font-medium text-slate-200">
              Ready to Investigate
            </p>
            <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-400">
              Choose a Demo Scenario in the top bar for an instant precomputed
              walkthrough, or upload/paste your documents on the right and click{" "}
              <strong>Run Live Investigation</strong>.
            </p>
          </div>
        )}

        {/* Honest Uncertainty Footer */}
        <footer className="border-t border-slate-800/80 pt-3 text-xs text-slate-500">
          PROOFLY investigates claims against your supplied documents only.
          Cross-model agreement reduces single-model bias but does not guarantee
          real-world truth.
        </footer>
      </div>
    </section>
  );
}
