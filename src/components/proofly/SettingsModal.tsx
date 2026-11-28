"use client";

import React from "react";
import { X } from "lucide-react";

export interface ModelCatalogItem {
  id: string;
  is_free: boolean;
  context_window: number | null;
  supports_structured_outputs: boolean;
}

interface SettingsModalProps {
  open: boolean;
  models: ModelCatalogItem[];
  generatorModel: string;
  verifierModel: string;
  byoApiKey: string;
  onClose: () => void;
  onSave: (next: {
    generatorModel: string;
    verifierModel: string;
    byoApiKey: string;
  }) => void;
}

export function SettingsModal({
  open,
  models,
  generatorModel,
  verifierModel,
  byoApiKey,
  onClose,
  onSave,
}: SettingsModalProps) {
  const [gen, setGen] = React.useState(generatorModel);
  const [ver, setVer] = React.useState(verifierModel);
  const [key, setKey] = React.useState(byoApiKey);

  React.useEffect(() => {
    setGen(generatorModel);
    setVer(verifierModel);
    setKey(byoApiKey);
  }, [generatorModel, verifierModel, byoApiKey, open]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSave({ generatorModel: gen, verifierModel: ver, byoApiKey: key });
          onClose();
        }}
        className="w-full max-w-md rounded-lg border border-slate-700 bg-[#0b0f19] p-4 shadow-xl"
      >
        <div className="mb-3 flex items-center justify-between">
          <h3 id="settings-modal-title" className="text-sm font-semibold text-slate-100">
            UnoRouter Model &amp; Key Settings
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 text-xs">
          <div>
            <label
              htmlFor="gen-model"
              className="mb-1 block font-medium text-slate-300"
            >
              Stage 1 Generator Model
            </label>
            <select
              id="gen-model"
              value={gen}
              onChange={(e) => setGen(e.target.value)}
              className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-slate-100"
            >
              {models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.id}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="ver-model"
              className="mb-1 block font-medium text-slate-300"
            >
              Stage 2 Independent Verifier Model
            </label>
            <select
              id="ver-model"
              value={ver}
              onChange={(e) => setVer(e.target.value)}
              className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-slate-100"
            >
              {models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.id}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="byo-key"
              className="mb-1 block font-medium text-slate-300"
            >
              BYO UnoRouter API Key (Optional, Session-Only)
            </label>
            <input
              id="byo-key"
              type="password"
              autoComplete="off"
              value={key}
              onChange={(e) => setKey(e.target.value)}
              placeholder="Leave blank to use server demo key if configured"
              className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-slate-100 placeholder:text-slate-500"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Held in browser memory only. Sent via X-UnoRouter-Key header and
              never logged or persisted.
            </p>
          </div>
        </div>

        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:text-white"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-500"
          >
            Save Settings
          </button>
        </div>
      </form>
    </div>
  );
}
