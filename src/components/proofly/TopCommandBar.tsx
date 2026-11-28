"use client";

import React from "react";
import { Download, KeyRound, ShieldCheck, Sparkles, Trash2 } from "lucide-react";
import type { DemoPack } from "@/lib/proofly/demo-packs";
import type { AuditResult } from "@/lib/proofly/types";

interface TopCommandBarProps {
  demoPacks: DemoPack[];
  activeDemoId: string | null;
  auditResult: AuditResult | null;
  isAuditing: boolean;
  hasByoKey: boolean;
  onSelectDemo: (pack: DemoPack) => void;
  onClearWorkspace: () => void;
  onOpenSettings: () => void;
  onExport: (format: "md" | "json") => void;
}

export function TopCommandBar({
  demoPacks,
  activeDemoId,
  auditResult,
  isAuditing,
  hasByoKey,
  onSelectDemo,
  onClearWorkspace,
  onOpenSettings,
  onExport,
}: TopCommandBarProps) {
  const isSnapshot = auditResult?.run_mode === "SNAPSHOT";
  const isLive = auditResult?.run_mode === "LIVE";

  return (
    <header className="border-b border-slate-800/90 bg-[#0b0f19] px-4 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Branding & Mode Badge */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded border border-blue-500/40 bg-blue-500/10 text-blue-400">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold tracking-wider text-slate-100">
                  PROOFLY
                </span>
                <span className="hidden text-xs text-slate-400 xl:inline">
                  Don&apos;t just get an answer. Investigate why it deserves to be trusted.
                </span>
              </div>
            </div>
          </div>

          {isSnapshot && (
            <span
              data-testid="run-mode-badge"
              className="rounded border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-300"
            >
              PRECOMPUTED DEMO
            </span>
          )}
          {isLive && (
            <span
              data-testid="run-mode-badge"
              className="rounded border border-blue-500/40 bg-blue-500/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-blue-300"
            >
              LIVE UNOROUTER RUN
            </span>
          )}
        </div>

        {/* Demo Selectors */}
        <div className="flex flex-wrap items-center gap-1.5">
          {demoPacks.map((pack, idx) => {
            const active = activeDemoId === pack.id;
            return (
              <button
                key={pack.id}
                type="button"
                disabled={isAuditing}
                onClick={() => onSelectDemo(pack)}
                className={`rounded border px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-50 ${
                  active
                    ? "border-blue-500/60 bg-blue-500/15 text-blue-200"
                    : "border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700 hover:text-slate-100"
                }`}
              >
                <Sparkles className="mr-1 inline h-3 w-3 text-blue-400" />
                {idx + 1}. {pack.title}
              </button>
            );
          })}
          <button
            type="button"
            disabled={isAuditing}
            onClick={onClearWorkspace}
            title="Clear workspace for custom BYOD audit"
            className="rounded border border-slate-800 bg-slate-900/50 px-2 py-1 text-xs text-slate-400 hover:border-slate-700 hover:text-slate-200 disabled:opacity-50"
          >
            <Trash2 className="mr-1 inline h-3 w-3" />
            New / Clear
          </button>
        </div>

        {/* Settings & Export */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenSettings}
            className={`rounded border px-2.5 py-1 text-xs font-medium transition-colors ${
              hasByoKey
                ? "border-blue-500/50 bg-blue-500/10 text-blue-300"
                : "border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700"
            }`}
          >
            <KeyRound className="mr-1.5 inline h-3.5 w-3.5" />
            UnoRouter {hasByoKey ? "(BYO Key)" : "Settings"}
          </button>

          <button
            type="button"
            disabled={!auditResult}
            onClick={() => onExport("md")}
            className="rounded border border-slate-800 bg-slate-900/70 px-2.5 py-1 text-xs text-slate-300 hover:border-slate-700 hover:text-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Download className="mr-1 inline h-3 w-3" />
            .md
          </button>
          <button
            type="button"
            disabled={!auditResult}
            onClick={() => onExport("json")}
            className="rounded border border-slate-800 bg-slate-900/70 px-2.5 py-1 text-xs text-slate-300 hover:border-slate-700 hover:text-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Download className="mr-1 inline h-3 w-3" />
            .json
          </button>
        </div>
      </div>
    </header>
  );
}
