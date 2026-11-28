# PROOFLY — Decision Log

**Project:** PROOFLY (Build Anything Hackathon 2026)  
**Last Updated:** 2026-11-28  

---

## Resolved Decisions

| ID | Date | Decision | Rationale |
| :--- | :--- | :--- | :--- |
| **D-001** | 2026-11-28 | **Positioning Pivot:** Build PROOFLY as a *Cross-Model Evidence & Contradiction Auditor*, not a generic "chat with PDFs" app. | NotebookLM & Perplexity already own basic source-grounded Q&A. Explicit contradiction detection + cross-model auditing creates sharp differentiation for judges. |
| **D-002** | 2026-11-28 | **Architecture Independence:** Zero dependency on Karyvex (no DB, no source code, no internal services). | Hackathon requires an original standalone project; keeps Karyvex's canonical architecture untouched. |
| **D-003** | 2026-11-28 | **UnoRouter Multi-Model Strategy:** Use distinct model families for Generation vs. Verification, plus a `:free` model fallback pool for `429` handling. | Leverages UnoRouter's 299-model unified gateway as a core architectural feature rather than a superficial API swap, while mitigating ~1 RPM free-tier rate limits. |
| **D-004** | 2026-11-28 | **Verification Authority Separation:** Non-LLM deterministic code has final veto power over verbatim quote validation. | Two LLMs agreeing does not guarantee correctness. Deterministic substring/offset checks prevent fabricated citations. |
| **D-005** | 2026-11-28 | **Closed-Corpus MVP Scope:** Support `.txt`, `.md`, text `.pdf`, and raw paste only; cut OCR, auth, cloud DB, and live web search. | 14-day timeline (Nov 28 → Dec 12) demands ruthless focus on reliability and first-30-second UX. |

---

## Unresolved Decisions (To Be Locked Before / During Phase 2)

| ID | Open Question | Options / Considerations | Target Resolution |
| :--- | :--- | :--- | :--- |
| **U-001** | **Tech Stack Selection:** Next.js full-stack (TypeScript) vs. FastAPI (Python) + React/Vite frontend? | Next.js gives single-repo deployment (Vercel); FastAPI gives cleaner Python PDF/NLP tooling + separate frontend deploy. | Phase 2 (Architecture) |
| **U-002** | **Public Live Demo Key Strategy:** How should the hosted live demo handle UnoRouter API costs/rate limits for judges? | Option A: Server-side free-tier pool key with strict per-IP rate limit + BYO key field.<br>Option B: Cached/pre-computed instant replay for Demo Packs + BYO key required for custom BYOD runs. | Phase 2 (Architecture) |
| **U-003** | **Exact UnoRouter Default Model Pair & Headers:** Which exact `:free` models have the highest reliability, JSON `structured_outputs` compliance, and uptime right now? | Verified `GET /api/pricing` shows `solar-mini-4:free`, `qwen3.8-27b:free`, `qwen3.8-flash:free`, `gemma-4-26b:free`, `mistral-small-3.2:free`. Need live smoke-test with actual UnoRouter API key to verify `429` headers and JSON mode behavior. | Phase 2 / Early Phase 3 |
| **U-004** | **Official Hackathon Judging Rubric & Submission Form Fields:** Are there specific rubric weights or required fields inside CircuitFeed's logged-in submission portal? | Static page metadata didn't expose detailed rubric weights; user should check CircuitFeed's registered participant dashboard. | Before Phase 5 (ideally Phase 2) |
| **U-005** | **Corpus Size & Chunking Limits for MVP:** Max documents per session and max total characters/tokens? | Need to balance against `:free` model context limits and `429` call budgets (e.g., max 5 docs / 100K chars per audit). | Phase 2 (Architecture) |
