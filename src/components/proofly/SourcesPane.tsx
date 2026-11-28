"use client";

import React, { useEffect, useRef, useState } from "react";
import { FileText, Plus, Upload, X } from "lucide-react";
import { CORPUS_LIMITS } from "@/lib/proofly/limits";
import type { SourceDocument } from "@/lib/proofly/types";
import { InlineRichText } from "./InlineRichText";

export interface PassageHighlight {
  doc_id: string;
  start_char: number;
  end_char: number;
}

interface SourcesPaneProps {
  sources: SourceDocument[];
  activeDocId: string | null;
  highlight: PassageHighlight | null;
  isAuditing: boolean;
  onSelectDoc: (docId: string) => void;
  onAddSource: (doc: SourceDocument) => void;
  onRemoveSource: (docId: string) => void;
}

export function SourcesPane({
  sources,
  activeDocId,
  highlight,
  isAuditing,
  onSelectDoc,
  onAddSource,
  onRemoveSource,
}: SourcesPaneProps) {
  const [showPasteModal, setShowPasteModal] = useState(false);
  const [pasteTitle, setPasteTitle] = useState("");
  const [pasteText, setPasteText] = useState("");
  const [ingestError, setIngestError] = useState<string | null>(null);
  const [isIngesting, setIsIngesting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const markRef = useRef<HTMLElement>(null);
  const tabRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const activeDoc =
    sources.find((s) => s.doc_id === activeDocId) ?? sources[0] ?? null;

  useEffect(() => {
    if (activeDoc) {
      const tabEl = tabRefs.current[activeDoc.doc_id];
      if (tabEl && typeof tabEl.scrollIntoView === "function") {
        tabEl.scrollIntoView({ behavior: "smooth", inline: "nearest", block: "nearest" });
      }
    }
  }, [activeDoc]);

  useEffect(() => {
    if (
      highlight &&
      activeDoc &&
      highlight.doc_id === activeDoc.doc_id &&
      markRef.current &&
      typeof markRef.current.scrollIntoView === "function"
    ) {
      markRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [highlight, activeDoc]);

  const totalChars = sources.reduce((sum, s) => sum + s.char_count, 0);

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setIngestError(null);
    setIsIngesting(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("title", file.name);
      formData.append(
        "existing_docs",
        JSON.stringify(sources.map((s) => ({ char_count: s.char_count })))
      );

      const res = await fetch("/api/ingest", { method: "POST", body: formData });
      const data = (await res.json()) as SourceDocument & {
        error?: { message?: string };
      };
      if (!res.ok) {
        setIngestError(data.error?.message ?? "Failed to ingest file.");
        return;
      }
      onAddSource(data);
    } catch {
      setIngestError("Network error while uploading file.");
    } finally {
      setIsIngesting(false);
    }
  }

  async function handlePasteSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!pasteText.trim()) return;
    setIngestError(null);
    setIsIngesting(true);
    try {
      const res = await fetch("/api/ingest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: pasteTitle.trim() || `Source ${sources.length + 1}`,
          format: "paste",
          raw_text: pasteText,
          existing_docs: sources.map((s) => ({ char_count: s.char_count })),
        }),
      });
      const data = (await res.json()) as SourceDocument & {
        error?: { message?: string };
      };
      if (!res.ok) {
        setIngestError(data.error?.message ?? "Failed to ingest text.");
        return;
      }
      onAddSource(data);
      setPasteTitle("");
      setPasteText("");
      setShowPasteModal(false);
    } catch {
      setIngestError("Network error while ingesting text.");
    } finally {
      setIsIngesting(false);
    }
  }

  function renderHighlightedText(doc: SourceDocument) {
    const text = doc.normalized_text;
    const isTarget =
      highlight &&
      highlight.doc_id === doc.doc_id &&
      highlight.start_char >= 0 &&
      highlight.end_char <= text.length &&
      highlight.start_char < highlight.end_char;

    if (!isTarget || !highlight) {
      return <span>{text}</span>;
    }

    const before = text.slice(0, highlight.start_char);
    const match = text.slice(highlight.start_char, highlight.end_char);
    const after = text.slice(highlight.end_char);

    return (
      <>
        <span>{before}</span>
        <mark
          ref={markRef}
          data-testid="highlighted-passage"
          className="rounded bg-blue-500/30 px-0.5 text-blue-100 ring-1 ring-blue-400/70"
        >
          {match}
        </mark>
        <span>{after}</span>
      </>
    );
  }

  return (
    <section
      aria-label="Sources Pane"
      className="flex h-full flex-col border-r border-slate-800/90 bg-[#080b13]"
    >
      {/* Header & Upload Controls */}
      <div className="flex items-center justify-between border-b border-slate-800/80 px-3 py-2.5">
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Sources ({sources.length}/{CORPUS_LIMITS.MAX_DOCUMENTS})
          </h2>
          <p className="font-mono text-[11px] text-slate-500">
            {totalChars.toLocaleString()} / {CORPUS_LIMITS.MAX_TOTAL_CHARS.toLocaleString()} chars
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.md,.markdown,.pdf"
            onChange={handleFileUpload}
            className="hidden"
            data-testid="file-upload-input"
          />
          <button
            type="button"
            disabled={isAuditing || isIngesting || sources.length >= CORPUS_LIMITS.MAX_DOCUMENTS}
            onClick={() => fileInputRef.current?.click()}
            className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-200 hover:border-blue-500/50 disabled:opacity-40"
          >
            <Upload className="mr-1 inline h-3 w-3 text-blue-400" />
            Upload
          </button>
          <button
            type="button"
            disabled={isAuditing || isIngesting || sources.length >= CORPUS_LIMITS.MAX_DOCUMENTS}
            onClick={() => setShowPasteModal(true)}
            className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-200 hover:border-blue-500/50 disabled:opacity-40"
          >
            <Plus className="mr-1 inline h-3 w-3 text-blue-400" />
            Paste
          </button>
        </div>
      </div>

      {ingestError && (
        <div
          role="alert"
          className="mx-3 mt-2 flex items-start justify-between rounded border border-rose-500/40 bg-rose-500/10 px-2.5 py-2 text-xs text-rose-200"
        >
          <span>{ingestError}</span>
          <button
            type="button"
            onClick={() => setIngestError(null)}
            className="ml-2 text-rose-300 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Source Tabs */}
      {sources.length > 0 && (
        <div className="flex gap-1 overflow-x-auto border-b border-slate-800/80 px-3 py-2">
          {sources.map((doc) => {
            const active = activeDoc?.doc_id === doc.doc_id;
            return (
              <div
                key={doc.doc_id}
                ref={(el) => {
                  tabRefs.current[doc.doc_id] = el;
                }}
                className={`flex shrink-0 items-center gap-1.5 rounded border px-2 py-1 text-xs ${
                  active
                    ? "border-blue-500/50 bg-blue-500/15 text-blue-200"
                    : "border-slate-800 bg-slate-900/60 text-slate-400 hover:text-slate-200"
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectDoc(doc.doc_id)}
                  className="flex items-center gap-1 text-left"
                >
                  <FileText className="h-3 w-3" />
                  <span className="max-w-[130px] truncate">{doc.title}</span>
                </button>
                {!isAuditing && (
                  <button
                    type="button"
                    aria-label={`Remove ${doc.title}`}
                    onClick={() => onRemoveSource(doc.doc_id)}
                    className="text-slate-500 hover:text-rose-300"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Source Document Viewer */}
      <div className="flex-1 overflow-y-auto p-3">
        {activeDoc ? (
          <div>
            <div className="mb-2 flex flex-wrap items-center gap-2 border-b border-slate-800/60 pb-2 font-mono text-[11px] text-slate-500">
              <span>id: {activeDoc.doc_id}</span>
              <span>•</span>
              <span>sha256: {activeDoc.sha256.slice(0, 8)}</span>
              <span>•</span>
              <span>{activeDoc.char_count.toLocaleString()} chars</span>
              {activeDoc.page_count !== null && (
                <>
                  <span>•</span>
                  <span>{activeDoc.page_count} page(s)</span>
                </>
              )}
            </div>
            <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-slate-300">
              {renderHighlightedText(activeDoc)}
            </pre>
          </div>
        ) : (
          <div className="flex h-full flex-col items-center justify-center text-center text-xs text-slate-500">
            <FileText className="mb-2 h-8 w-8 text-slate-700" />
            <p className="text-slate-300">No source documents loaded.</p>
            <p className="mt-1 max-w-xs text-slate-500">
              <InlineRichText text="Upload `.txt`, `.md`, or text-based `.pdf` files, paste text, or select a Demo Scenario above." />
            </p>
          </div>
        )}
      </div>

      {/* Paste Modal */}
      {showPasteModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="paste-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
        >
          <form
            onSubmit={handlePasteSubmit}
            className="w-full max-w-lg rounded-lg border border-slate-700 bg-[#0b0f19] p-4 shadow-xl"
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 id="paste-modal-title" className="text-sm font-semibold text-slate-100">
                Paste Source Text
              </h3>
              <button
                type="button"
                onClick={() => setShowPasteModal(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              type="text"
              value={pasteTitle}
              onChange={(e) => setPasteTitle(e.target.value)}
              placeholder="Source title (e.g., Vendor SLA)"
              className="mb-2 w-full rounded border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
            />
            <textarea
              required
              rows={8}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder="Paste document text here..."
              className="mb-3 w-full rounded border border-slate-700 bg-slate-900 p-3 font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowPasteModal(false)}
                className="rounded border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isIngesting}
                className="rounded bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-500 disabled:opacity-50"
              >
                {isIngesting ? "Ingesting..." : "Add Source"}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
