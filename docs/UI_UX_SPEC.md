# PROOFLY — UI / UX Specification (3-Pane Audit Workspace)

**Date:** 2026-11-28  
**Design Goal:** Audit-first clarity. A judge must understand *what was claimed, what was verified, and what conflicts* within 30 seconds.

---

## 1. Layout Architecture

### Top Command Bar
- **Brand:** `PROOFLY` + tagline *"Don't just trust AI. See why it deserves your trust."*
- **Mode Badge:** `PRE-COMPUTED SNAPSHOT` (amber/slate pill) vs `LIVE UNOROUTER RUN` (emerald pill).
- **Demo Scenario Switcher:** 3 quick-load pills (`1. Contract vs SLA`, `2. Research Conflict`, `3. RFC vs Runbook`) + `New / BYOD Audit`.
- **Actions:** `UnoRouter Settings` (Model Pair + optional BYO Key modal) | `Export Report (.md / .json)`.

### 3-Pane Split Workspace (Desktop >= 1024px; Tabbed on Mobile)

| Pane | Width | Primary Responsibility |
| :--- | :--- | :--- |
| **Left Pane: Source Inspector** | `32%` | Document tabs (`Doc 1`, `Doc 2`, `Doc 3`), upload/paste drawer, and full normalized document text viewer. When a user clicks any Claim or Contradiction, this pane **auto-scrolls and highlights** the exact `[start_char..end_char]` passage in yellow/coral. |
| **Center Pane: Answer & Claims Ledger** | `38%` | Question bar + `Run Audit` button. **Trust Summary Bar** (counts of `Supported`, `Partial`, `Contradicted`, `Unverified`). Collapsible synthesized Answer, followed by **Atomic Claim Cards**—each showing Verdict Badge, Rationale, and clickable Verified Quote chips. |
| **Right Pane: Contradictions & Telemetry** | `30%` | **Contradiction Detector** (Side-by-side `Source A` vs `Source B` quote cards), **UnoRouter Model Provenance** (Generator model vs Verifier model, latency, fallback events), and **Deterministic Guardrail Stats** (e.g., `5/5 quotes verified in source text; 0 fabricated`). |

---

## 2. Verdict Visual System

| Verdict | Badge Color | Meaning Shown to User |
| :--- | :--- | :--- |
| `SUPPORTED` | Emerald Green | Directly backed by >= 1 deterministically verified source quote. |
| `PARTIALLY_SUPPORTED` | Amber | Core fact exists, but scope/caveat in source is narrower than claim. |
| `CONTRADICTED` | Coral Red | Conflicting evidence found across sources (links to Contradiction Card). |
| `UNVERIFIED` | Slate Gray | Insufficient evidence in supplied sources, OR LLM quote failed deterministic check. |
| `VERIFICATION_UNAVAILABLE` | Muted Purple | Verifier stage failed/degraded; claim is NOT verified. |

---

## 3. Required UI States

1. **Empty State (First Load / New Audit):**
   - Clean welcome card with **3 1-Click Demo Scenario buttons** prominently centered + `"Or upload/paste your own documents"` dropzone.
2. **Loading / Streaming State:**
   - Progressive 4-step pipeline indicator at top of Center Pane:
     `[✓] Multi-Doc Retrieval` -> `[✓] Generator (qwen3.8-27b:free)` -> `[●] Cross-Model Verifier (solar-mini-4:free)` -> `[ ] Deterministic Quote Check`.
   - Answer renders as soon as Stage 1 completes while Stage 2/3 run.
3. **Uncertain / Degraded State:**
   - If any claim is `UNVERIFIED` or downgraded by the deterministic quote engine, show an explicit **"Honest Uncertainty"** callout explaining what evidence is missing or why a quote was rejected.
   - Permanent subtle footer/banner: *"PROOFLY audits claims against your supplied documents using cross-model verification. It does not guarantee real-world truth."*
4. **Error / Rate-Limit State:**
   - Clear banner on `429` exhaustion or scanned PDF upload, with 1-click recovery (`"Paste your UnoRouter API key"` or `"View Pre-Computed Snapshot"`).
5. **Completed State:**
   - Full interactive 3-pane audit with synchronized claim-to-passage highlighting and enabled Export button.
