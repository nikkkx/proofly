"use client";

import React, { useState } from "react";
import { ChevronDown, ChevronRight, HelpCircle, ShieldCheck } from "lucide-react";
import type { ValidatedEvidence, VerifiedClaim } from "@/lib/proofly/types";
import { InlineRichText } from "./InlineRichText";
import type { PassageHighlight } from "./SourcesPane";
import { VerdictBadge } from "./VerdictBadge";

interface ClaimInvestigationCardProps {
  claim: VerifiedClaim;
  onJumpToEvidence: (highlight: PassageHighlight) => void;
}

export function ClaimInvestigationCard({
  claim,
  onJumpToEvidence,
}: ClaimInvestigationCardProps) {
  const [traceOpen, setTraceOpen] = useState(false);

  const supporting = claim.supporting_evidence ?? claim.evidence ?? [];
  const counter = claim.counter_evidence ?? [];

  function renderQuoteChip(ev: ValidatedEvidence, variant: "support" | "counter", idx: number) {
    const isCounter = variant === "counter";
    return (
      <button
        key={`${claim.claim_id}_${variant}_${idx}`}
        type="button"
        onClick={() =>
          onJumpToEvidence({
            doc_id: ev.doc_id,
            start_char: ev.start_char,
            end_char: ev.end_char,
          })
        }
        className={`group flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-left text-xs transition-colors ${
          isCounter
            ? "border-rose-500/35 bg-rose-500/10 text-rose-200 hover:border-rose-400/70"
            : "border-blue-500/35 bg-blue-500/10 text-blue-200 hover:border-blue-400/70"
        }`}
      >
        <span className="font-medium">{ev.doc_title}</span>
        <span className="font-mono text-[11px] opacity-75">
          [{ev.start_char}..{ev.end_char}
          {ev.page_number !== null ? ` p.${ev.page_number}` : ""}]
        </span>
        <ChevronRight className="h-3.5 w-3.5 opacity-70 transition-transform group-hover:translate-x-0.5" />
      </button>
    );
  }

  return (
    <article className="rounded-lg border border-slate-800/90 bg-[#0b0f19] p-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <VerdictBadge verdict={claim.verdict} />
        {claim.downgraded && (
          <span className="rounded border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 font-mono text-[11px] text-amber-300">
            DOWNGRADED FROM {claim.original_llm_verdict}
          </span>
        )}
      </div>

      <h4 className="text-sm font-medium leading-snug text-slate-100">
        <InlineRichText text={claim.text} />
      </h4>
      <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
        <InlineRichText text={claim.rationale} />
      </p>

      {claim.downgrade_reason && (
        <div className="mt-2.5 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
          <strong>Deterministic Guardrail:</strong> {claim.downgrade_reason}
        </div>
      )}

      {/* Supporting & Counter Evidence */}
      {(supporting.length > 0 || counter.length > 0) && (
        <div className="mt-3 space-y-2">
          {supporting.length > 0 && (
            <div>
              <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Supporting Evidence
              </div>
              <div className="flex flex-wrap gap-2">
                {supporting.map((ev, i) => renderQuoteChip(ev, "support", i))}
              </div>
            </div>
          )}

          {counter.length > 0 && (
            <div>
              <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-rose-300/90">
                Counter-Evidence / Challenge
              </div>
              <div className="flex flex-wrap gap-2">
                {counter.map((ev, i) => renderQuoteChip(ev, "counter", i))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Missing Evidence / What Would Change Conclusion */}
      {(claim.missing_evidence_note || claim.what_would_change_conclusion) && (
        <div className="mt-3 rounded-md border border-slate-800 bg-slate-900/60 px-3 py-2 text-xs text-slate-300">
          {claim.missing_evidence_note && (
            <p>
              <strong className="text-slate-200">Missing Evidence:</strong>{" "}
              {claim.missing_evidence_note}
            </p>
          )}
          {claim.what_would_change_conclusion && (
            <p className={claim.missing_evidence_note ? "mt-1" : ""}>
              <HelpCircle className="mr-1 inline h-3.5 w-3.5 text-blue-400" />
              <strong className="text-slate-200">
                What would change this conclusion:
              </strong>{" "}
              {claim.what_would_change_conclusion}
            </p>
          )}
        </div>
      )}

      {/* Progressive Disclosure: Model & Deterministic Trace */}
      {claim.model_contributions && (
        <div className="mt-3 border-t border-slate-800/70 pt-2.5">
          <button
            type="button"
            onClick={() => setTraceOpen((prev) => !prev)}
            className="flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-blue-300"
          >
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${
                traceOpen ? "rotate-180" : ""
              }`}
            />
            Inspect Model &amp; Deterministic Trace
          </button>

          {traceOpen && (
            <dl className="mt-2 space-y-1.5 rounded-md border border-slate-800/80 bg-[#07090f] p-2.5 text-xs">
              <div>
                <dt className="font-semibold text-slate-400">
                  1. Generator Proposal:
                </dt>
                <dd className="text-slate-300">
                  {claim.model_contributions.stage1_proposal}
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-slate-400">
                  2. Independent Challenge:
                </dt>
                <dd className="text-slate-300">
                  {claim.model_contributions.stage2_challenge}
                </dd>
              </div>
              <div>
                <dt className="flex items-center gap-1 font-semibold text-emerald-300">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  3. Deterministic Quote Guard:
                </dt>
                <dd className="text-slate-300">
                  {claim.model_contributions.deterministic_status}
                </dd>
              </div>
            </dl>
          )}
        </div>
      )}
    </article>
  );
}
