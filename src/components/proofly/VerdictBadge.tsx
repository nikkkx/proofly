"use client";

import React from "react";
import type { ClaimVerdict } from "@/lib/proofly/types";

const VERDICT_STYLES: Record<
  string,
  { label: string; classes: string }
> = {
  SUPPORTED: {
    label: "SUPPORTED",
    classes: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
  },
  PARTIALLY_SUPPORTED: {
    label: "PARTIALLY SUPPORTED",
    classes: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  },
  CONTRADICTED: {
    label: "CONTRADICTED",
    classes: "border-rose-500/40 bg-rose-500/10 text-rose-300",
  },
  INSUFFICIENT_EVIDENCE: {
    label: "INSUFFICIENT EVIDENCE",
    classes: "border-slate-500/40 bg-slate-500/15 text-slate-300",
  },
  MIXED_EVIDENCE: {
    label: "MIXED EVIDENCE",
    classes: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  },
  UNVERIFIED: {
    label: "UNVERIFIED",
    classes: "border-slate-600/60 bg-slate-800/80 text-slate-300",
  },
  VERIFICATION_UNAVAILABLE: {
    label: "VERIFICATION UNAVAILABLE",
    classes: "border-purple-500/40 bg-purple-500/10 text-purple-300",
  },
};

export function VerdictBadge({ verdict }: { verdict: ClaimVerdict | string }) {
  const style = VERDICT_STYLES[verdict] ?? VERDICT_STYLES.UNVERIFIED;
  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 font-mono text-[11px] font-semibold tracking-wider ${style.classes}`}
    >
      {style.label}
    </span>
  );
}
