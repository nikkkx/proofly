"use client";

import React, { useEffect, useRef, useState } from "react";
import type { DemoPack } from "@/lib/proofly/demo-packs";
import { streamAuditSse } from "@/lib/proofly/sse-client";
import type { AuditResult, SourceDocument } from "@/lib/proofly/types";
import { AuditInsightsPane } from "./AuditInsightsPane";
import { ClaimsPane } from "./ClaimsPane";
import { type ModelCatalogItem, SettingsModal } from "./SettingsModal";
import { type PassageHighlight, SourcesPane } from "./SourcesPane";
import { TopCommandBar } from "./TopCommandBar";

interface ProoflyWorkspaceProps {
  initialDemoPacks: DemoPack[];
}

export function ProoflyWorkspace({ initialDemoPacks }: ProoflyWorkspaceProps) {
  const firstPack = initialDemoPacks[0] ?? null;

  const [demoPacks] = useState<DemoPack[]>(initialDemoPacks);
  const [activeDemoId, setActiveDemoId] = useState<string | null>(
    firstPack?.id ?? null
  );
  const [sources, setSources] = useState<SourceDocument[]>(
    firstPack?.sources ?? []
  );
  const [activeDocId, setActiveDocId] = useState<string | null>(
    firstPack?.sources[0]?.doc_id ?? null
  );
  const [question, setQuestion] = useState<string>(firstPack?.question ?? "");
  const [auditResult, setAuditResult] = useState<AuditResult | null>(
    firstPack?.precomputed_snapshot ?? null
  );
  const [highlight, setHighlight] = useState<PassageHighlight | null>(null);

  // SSE / Live audit state
  const [isAuditing, setIsAuditing] = useState(false);
  const [activeStage, setActiveStage] = useState<string | null>(null);
  const [streamingAnswer, setStreamingAnswer] = useState<string | null>(null);
  const [auditError, setAuditError] = useState<{
    code: string;
    message: string;
  } | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Mobile pane switcher (< 1024px)
  const [mobilePane, setMobilePane] = useState<"sources" | "claims" | "insights">(
    "claims"
  );

  // UnoRouter settings
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [models, setModels] = useState<ModelCatalogItem[]>([
    {
      id: "mistral-small-3.2:free",
      is_free: true,
      context_window: 128000,
      supports_structured_outputs: true,
    },
    {
      id: "claude-haiku-4.5:free",
      is_free: true,
      context_window: 200000,
      supports_structured_outputs: true,
    },
  ]);
  const [generatorModel, setGeneratorModel] = useState("mistral-small-3.2:free");
  const [verifierModel, setVerifierModel] = useState("claude-haiku-4.5:free");
  const [byoApiKey, setByoApiKey] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/models")
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          data: {
            models?: ModelCatalogItem[];
            default_generator?: string;
            default_verifier?: string;
          } | null
        ) => {
          if (!active || !data) return;
          if (Array.isArray(data.models) && data.models.length > 0) {
            setModels(data.models);
          }
          if (data.default_generator) setGeneratorModel(data.default_generator);
          if (data.default_verifier) setVerifierModel(data.default_verifier);
        }
      )
      .catch(() => {
        // Keep static fallback pool on failure
      });
    return () => {
      active = false;
    };
  }, []);

  function handleSelectDemo(pack: DemoPack) {
    abortRef.current?.abort();
    setActiveDemoId(pack.id);
    setSources(pack.sources);
    setActiveDocId(pack.sources[0]?.doc_id ?? null);
    setQuestion(pack.question);
    setAuditResult(pack.precomputed_snapshot);
    setHighlight(null);
    setAuditError(null);
    setStreamingAnswer(null);
    setIsAuditing(false);
    setActiveStage(null);
  }

  function handleClearWorkspace() {
    abortRef.current?.abort();
    setActiveDemoId(null);
    setSources([]);
    setActiveDocId(null);
    setQuestion("");
    setAuditResult(null);
    setHighlight(null);
    setAuditError(null);
    setStreamingAnswer(null);
    setIsAuditing(false);
    setActiveStage(null);
  }

  function handleAddSource(doc: SourceDocument) {
    setActiveDemoId(null);
    setSources((prev) => [...prev, doc]);
    setActiveDocId(doc.doc_id);
  }

  function handleRemoveSource(docId: string) {
    setActiveDemoId(null);
    setSources((prev) => {
      const next = prev.filter((s) => s.doc_id !== docId);
      if (activeDocId === docId) {
        setActiveDocId(next[0]?.doc_id ?? null);
      }
      return next;
    });
  }

  function handleJumpToEvidence(nextHighlight: PassageHighlight) {
    setActiveDocId(nextHighlight.doc_id);
    setHighlight(nextHighlight);
    setMobilePane("sources");
  }

  async function handleRunLiveAudit() {
    if (!question.trim() || sources.length === 0 || isAuditing) return;

    const controller = new AbortController();
    abortRef.current = controller;

    setIsAuditing(true);
    setActiveStage("retrieving");
    setStreamingAnswer(null);
    setAuditError(null);
    setAuditResult(null);
    setHighlight(null);

    await streamAuditSse({
      question,
      sources,
      generatorModel,
      verifierModel,
      byoApiKey,
      signal: controller.signal,
      callbacks: {
        onStage: (evt) => setActiveStage(evt.stage),
        onAnswer: (evt) => setStreamingAnswer(evt.answer_markdown),
        onComplete: (res) => {
          setAuditResult(res);
          setActiveStage(null);
          setIsAuditing(false);
        },
        onError: (err) => {
          setAuditError(err);
          setActiveStage(null);
          setIsAuditing(false);
        },
      },
    });
  }

  function handleCancelAudit() {
    abortRef.current?.abort();
    setIsAuditing(false);
    setActiveStage(null);
  }

  async function handleExport(format: "md" | "json") {
    if (!auditResult) return;
    const res = await fetch("/api/export", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ format, audit: auditResult }),
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `proofly-audit-${auditResult.audit_id}.${format}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#07090f]">
      <TopCommandBar
        demoPacks={demoPacks}
        activeDemoId={activeDemoId}
        auditResult={auditResult}
        isAuditing={isAuditing}
        hasByoKey={byoApiKey.trim().length > 0}
        onSelectDemo={handleSelectDemo}
        onClearWorkspace={handleClearWorkspace}
        onOpenSettings={() => setSettingsOpen(true)}
        onExport={handleExport}
      />

      {/* Mobile Pane Switcher */}
      <div className="grid grid-cols-3 border-b border-slate-800 bg-[#0b0f19] lg:hidden">
        {(["sources", "claims", "insights"] as const).map((pane) => (
          <button
            key={pane}
            type="button"
            onClick={() => setMobilePane(pane)}
            className={`py-2 text-xs font-medium capitalize ${
              mobilePane === pane
                ? "border-b-2 border-blue-500 text-blue-300"
                : "text-slate-400"
            }`}
          >
            {pane}
          </button>
        ))}
      </div>

      {/* 3-Pane Split Workspace */}
      <main className="grid flex-1 overflow-hidden lg:grid-cols-[32%_38%_30%]">
        <div
          className={`h-full overflow-hidden ${
            mobilePane === "sources" ? "block" : "hidden lg:block"
          }`}
        >
          <SourcesPane
            sources={sources}
            activeDocId={activeDocId}
            highlight={highlight}
            isAuditing={isAuditing}
            onSelectDoc={setActiveDocId}
            onAddSource={handleAddSource}
            onRemoveSource={handleRemoveSource}
          />
        </div>

        <div
          className={`h-full overflow-hidden ${
            mobilePane === "claims" ? "block" : "hidden lg:block"
          }`}
        >
          <ClaimsPane
            question={question}
            sourcesCount={sources.length}
            isAuditing={isAuditing}
            activeStage={activeStage}
            streamingAnswer={streamingAnswer}
            auditError={auditError}
            auditResult={auditResult}
            onQuestionChange={setQuestion}
            onRunLiveAudit={handleRunLiveAudit}
            onCancelAudit={handleCancelAudit}
            onJumpToEvidence={handleJumpToEvidence}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        </div>

        <div
          className={`h-full overflow-hidden ${
            mobilePane === "insights" ? "block" : "hidden lg:block"
          }`}
        >
          <AuditInsightsPane
            auditResult={auditResult}
            onJumpToEvidence={handleJumpToEvidence}
          />
        </div>
      </main>

      <SettingsModal
        open={settingsOpen}
        models={models}
        generatorModel={generatorModel}
        verifierModel={verifierModel}
        byoApiKey={byoApiKey}
        onClose={() => setSettingsOpen(false)}
        onSave={({ generatorModel: g, verifierModel: v, byoApiKey: k }) => {
          setGeneratorModel(g);
          setVerifierModel(v);
          setByoApiKey(k);
        }}
      />
    </div>
  );
}
