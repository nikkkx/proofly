# PROOFLY — Product Direction & Flagship Experience Spec

**Positioning:** Cross-Model Evidence Intelligence & Contradiction Auditor  
**Core Promise:** *"Don't just get an answer. Investigate why it deserves to be trusted."*  
**Central Unit:** A **Claim**, not a chat message.

---

## 1. Flagship Experience: Evidence Investigation

The investigation progresses through **6 real backend-driven stages**:

| Stage | Label | Real Underlying Operation |
| :--- | :--- | :--- |
| **A** | `INGEST` | Sources parsed, normalized, SHA-256 hashed, and chunked with exact character offsets. |
| **B** | `UNDERSTAND` | Multi-doc BM25 retrieval + Stage 1 Generator extracts atomic claims, initial synthesis, and uncertainty. |
| **C** | `CHALLENGE` | Stage 2 Independent Verifier (different model family) searches raw chunks for supporting AND counter-evidence. |
| **D** | `RECONCILE` | Identifies unresolved contradictions vs. resolved precedence clauses. |
| **E** | `VALIDATE` | Non-LLM Deterministic Quote & Offset Guard verifies every quote and downgrades ungrounded claims. |
| **F** | `CONCLUDE` | Assembles Executive Finding, Claim Investigation Cards, and Unresolved Questions. |

---

## 2. Information Hierarchy & Progressive Disclosure

1. **Top Command Bar:** Brand + Mode Pill (`PRECOMPUTED DEMO` vs `LIVE UNOROUTER RUN`) + 3 Scenario Pills + `New Investigation` + `UnoRouter Settings` + `Export (.md / .json)`.
2. **Investigation Context & 6-Stage Rail:** Shows *why these documents matter* + live/completed stage progression.
3. **Executive Finding Banner:** 1–2 sentence bottom-line decision brief + verdict counts + quick-jump to critical contradictions or unverified gaps.
4. **Main Workspace (Desktop 2+1 Balanced Grid; Mobile Tabs):**
   - **Primary Investigation Column (Left/Center, `62%`):**
     - **Claim Investigation Cards** (central unit): Verdict badge, plain-English claim, **Supporting Evidence** vs **Counter-Evidence** clickable quote chips, and **"What would change this conclusion?"**
     - Progressive Disclosure (`Inspect Trace` toggle per card): reveals Stage 1 Proposal, Stage 2 Challenge, and Stage 3 Deterministic Verification status.
     - **Contradictions & Resolved Precedence Section** + **Unresolved Questions**.
     - Collapsible **Synthesized Summary** & **Model Provenance / Retrieval Notes** at bottom (technical depth on demand, not cluttering the top).
   - **Source Passage Inspector (Right, `38%`):**
     - Clean document reader with source tabs, `Upload` / `Paste` controls, and smooth auto-scroll `<mark>` passage highlighting with surrounding context.

---

## 3. Epistemic & Engineering Guardrails (Unchanged)
- Two models agreeing does **not** prove truth.
- Deterministic code holds final veto power over quote validity and `SUPPORTED` verdicts.
- Explicit precedence clauses are separated from unresolved contradictions.
- `PRECOMPUTED DEMO` snapshots are never presented as live model executions.
