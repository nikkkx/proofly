# PROOFLY — Phase 2 Decision Log & Phase 1 Validation

**Date:** 2026-11-28  

---

## 1. Phase 1 Validation Findings

Before locking Phase 2 architecture, `docs/PRD.md` was audited for gaps and feasibility:

| Finding ID | Type | Issue in Phase 1 PRD | Phase 2 Resolution / Correction |
| :--- | :--- | :--- | :--- |
| **V-001** | Ambiguity | `P0.1` referenced "MVP corpus limits" without numbers. | Locked in `TECH_STACK_DECISION.md`: max 5 docs, 2 MB/file, 40K chars/doc, 100K total chars. |
| **V-002** | Feasibility / Rate Limit | `P0.2` proposed UnoRouter embeddings without specifying batching; per-chunk embedding calls on `:free` (~1 RPM) would immediately hit `429`. | Changed to **BM25-first + optional single-batch `/v1/embeddings`** (`qwen3-embedding-8b:free`, 40,960 ctx) with silent BM25 fallback. |
| **V-003** | Scope / Latency | `P0.6` didn't bound Contradiction Detection complexity ($O(N^2)$ pairwise chunk checks would blow up latency). | Bounded to **1 batched Verifier + Contradiction pass** over top-12 multi-doc chunks + Generator claims. |
| **V-004** | Measurability | `P0.8` stated "< 1 second" load without distinguishing UI snapshot load vs live API latency. | Clarified: Pre-computed snapshot loads in `< 1s`; live UnoRouter execution is progressive via SSE (`~5–25s` upstream dependent). |

---

## 2. Phase 2 Resolved Decisions

| ID | Decision | Rationale |
| :--- | :--- | :--- |
| **D-006** | **Next.js (App Router, TypeScript) + Tailwind CSS** on Vercel. | Single deployment, zero cold-start sleep, shared TS types between Deterministic Validator and UI, native SSE streaming. |
| **D-007** | **Hybrid Demo Key Strategy:** Pre-computed `SNAPSHOT` for instant `< 1s` demo + `LIVE RUN` via rate-limited server demo key or BYO `X-UnoRouter-Key`. | Protects 30s judge experience against `:free` `429` throttling while enabling real live audits. |
| **D-008** | **Stateless Server + Session-Scoped Client State.** | Zero DB setup, zero persistent user data retention, automatic wipe on tab close. |
| **D-009** | **Default Heterogeneous `:free` Pair:** Generator `qwen3.8-27b:free` (Qwen) + Verifier `solar-mini-4:free` (Upstage), with cross-family fallback pools. | Verified via live `GET /api/pricing` (`supportsResponseFormat: true`, `structured_outputs: true`). |
| **D-010** | **2-Call Core LLM Pipeline + Deterministic Stage 3:** Stage 1 (Generator) + Stage 2 (Combined Claim Verifier & Contradiction Auditor) + Stage 3 (Non-LLM Quote Validator). | Minimizes `:free` RPM pressure (2 LLM calls/audit instead of 10+) while preserving strict Generator/Verifier separation. |

---

## 3. Remaining Open Items / Blockers

| ID | Item | Owner / Action |
| :--- | :--- | :--- |
| **U-003** | **Live UnoRouter Key Smoke-Test:** Verify actual JSON adherence, `429` `Retry-After` behavior, and latency for `qwen3.8-27b:free` and `solar-mini-4:free` using a real UnoRouter API key. | Execute first in Phase 3 before building UI around those exact model IDs. |
| **U-004** | **CircuitFeed Submission Portal Check:** Verify any hidden rubric weights or submission form fields inside the logged-in CircuitFeed hackathon portal. | User to check before Phase 5. |
