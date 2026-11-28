"use client";

import React from "react";
import { Check, CircleDot } from "lucide-react";

const STAGES = [
  { key: "ingest", code: "A", label: "Ingest" },
  { key: "understand", code: "B", label: "Understand" },
  { key: "challenge", code: "C", label: "Challenge" },
  { key: "reconcile", code: "D", label: "Reconcile" },
  { key: "validate", code: "E", label: "Validate" },
  { key: "conclude", code: "F", label: "Conclude" },
] as const;

interface InvestigationRailProps {
  isAuditing: boolean;
  activeStage: string | null;
  hasResult: boolean;
  isDegraded: boolean;
}

export function InvestigationRail({
  isAuditing,
  activeStage,
  hasResult,
  isDegraded,
}: InvestigationRailProps) {
  const activeIdx = STAGES.findIndex((s) => s.key === activeStage);

  return (
    <div
      data-testid="investigation-rail"
      className="grid grid-cols-3 gap-1.5 rounded-lg border border-slate-800/90 bg-[#0b0f19] p-2 sm:grid-cols-6"
    >
      {STAGES.map((stage, idx) => {
        const isCompleted =
          (!isAuditing && hasResult && !(isDegraded && idx >= 2)) ||
          (isAuditing && activeIdx > idx);
        const isCurrent = isAuditing && activeIdx === idx;

        return (
          <div
            key={stage.key}
            className={`flex items-center gap-1.5 rounded border px-2 py-1.5 text-xs transition-colors ${
              isCurrent
                ? "border-blue-500/60 bg-blue-500/15 text-blue-200"
                : isCompleted
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
                  : "border-slate-800/80 bg-slate-900/40 text-slate-500"
            }`}
          >
            {isCurrent ? (
              <CircleDot className="h-3.5 w-3.5 shrink-0 animate-pulse text-blue-400" />
            ) : isCompleted ? (
              <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
            ) : (
              <span className="font-mono text-[11px] text-slate-600">
                {stage.code}
              </span>
            )}
            <span className="truncate font-medium">{stage.label}</span>
          </div>
        );
      })}
    </div>
  );
}
