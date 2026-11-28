# PROOFLY — Product Redesign Audit

**Date:** 2026-11-28  
**Project:** `/home/nikk/.gemini/antigravity/scratch/proofly`  
**Audit Scope:** Full implementation, UX, AI orchestration, and first-30-second experience.

---

## 1. What Feels Generic Today
1. **Debug-Console Visuals:** The 3-pane layout (`32% / 38% / 30%`) opens directly into dense `11px–12px` monospace text blocks and raw telemetry tables (`0ms`, `sha256`, `chars 125..209`), feeling like an internal developer tool rather than an executive decision-intelligence product.
2. **Summary-First Instead of Claim-First:** The Center Pane leads with `Synthesized Answer` (looking like a chatbot response) instead of a clear **Executive Finding** + **Claim-by-Claim Investigation**.
3. **Flat Evidence Presentation:** `VerifiedClaim.evidence[]` lumps all quotes into a single array instead of separating **Supporting Evidence** from **Counter-Evidence / Challenging Passages**.
4. **Hidden Cross-Model Reasoning:** The user sees two model names in a telemetry box (`mistral-small-3.2:free` / `claude-haiku-4.5:free`), but cannot inspect *what Stage 1 proposed* vs. *what Stage 2 challenged* vs. *what deterministic code proved* for each claim.
5. **No "What Would Change This Conclusion?":** `UNVERIFIED` and `PARTIALLY_SUPPORTED` claims state what is missing in dry technical notes, rather than guiding the decision-maker on what evidence would resolve the uncertainty.

---

## 2. What Currently Provides Real Value (Preserve!)
- **Deterministic Quote & Offset Validator (`quote-validator.ts`):** Non-LLM final authority with exact & Unicode/whitespace-normalized offset mapping (`normToOrigStart`/`normToOrigEnd`), ambiguity rejection, and automatic `UNVERIFIED` downgrades.
- **Cross-Model Separation (`UnoRouterClient`):** Heterogeneous Generator + Verifier pools with `429` `Retry-After` handling and `403 MODEL_ACCESS_DENIED` rotation.
- **Multi-Doc BM25 Coverage (`bm25.ts`):** Prevents long documents from crowding out short contradicting ones.
- **Honest Failure States:** Clear `DEGRADED` (`VERIFICATION_UNAVAILABLE`), `PRECOMPUTED DEMO` vs `LIVE UNOROUTER RUN` distinction, and zero client-side key leakage.

---

## 3. Technically Implemented But Poorly Communicated
- **6-Stage Pipeline:** Currently collapsed into 4 generic SSE pills (`Multi-Doc Retrieval`, `Generator`, `Verifier`, `Quote Check`). Users don't feel the adversarial *Understand -> Challenge -> Reconcile -> Validate -> Conclude* investigation arc.
- **Precedence vs. Unresolved Contradiction Logic:** `prompts.ts` already distinguishes resolved precedence clauses from unresolved contradictions, but the UI has no dedicated representation for *Resolved Precedence* vs. *Unresolved Contradiction*.
- **Demo Storytelling:** Demo 1, 2, and 3 pills give no immediate context on *why these documents matter* before clicking.

---

## 4. Prioritized Redesign Decisions

| Priority | Decision | Impact |
| :--- | :--- | :--- |
| **R-1** | **Upgraded Intelligence Schema (Backward-Compatible):** Add `executive_finding`, `unresolved_questions[]`, `supporting_evidence[]`, `counter_evidence[]`, `model_contributions` (`stage1_proposal`, `stage2_challenge`, `deterministic_status`), `what_would_change_conclusion`, and `resolved_precedences[]` to `AuditResult` + prompts + pipeline. | Makes AI intelligence genuinely inspectable and differentiated. |
| **R-2** | **True 6-Stage Evidence Investigation Rail:** `INGEST` → `UNDERSTAND` → `CHALLENGE` → `RECONCILE` → `VALIDATE` → `CONCLUDE`, emitted by real backend operations (never fake timers). | Communicates the adversarial investigation workflow clearly. |
| **R-3** | **Executive-First + Progressive Disclosure UI:** Lead with **Executive Finding** + **Claim Investigation Cards** (`14px` readable typography, generous spacing, supporting vs. counter-evidence chips, expandable `Inspect Investigation Trace` drawer), and a clean collapsible/inspectable **Source Passage Inspector** & **Contradiction / Precedence Matrix**. | Transforms debug console into a premium intelligence workspace understandable in < 30s by non-technical judges. |
| **R-4** | **Richer Demo Storytelling:** Add `why_it_matters` context cards for all 3 scenarios + updated `PRECOMPUTED DEMO` snapshots with full supporting/counter-evidence, model contributions, and unresolved questions (every quote still 100% deterministically validated). | Makes the first 30 seconds unforgettable. |
