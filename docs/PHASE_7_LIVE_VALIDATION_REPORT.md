# PROOFLY — Phase 7 Live Intelligence Validation Report

**Date:** 2026-11-28  
**Project:** `/home/nikk/.gemini/antigravity/scratch/proofly`  
**Git Baseline:** `main` at `4bbfab035efab6e07e9f137872762faf5f47e195` (local redesign uncommitted per Phase 7 boundaries; `.env.local` ignored and never exposed)  
**Recommendation:** **READY FOR DEPLOYMENT** (push redesign commit to `nikkkx/proofly` and redeploy Vercel)

---

## 1. Live Verified (Real UnoRouter Execution on Local Production Server)

Executed **1 controlled end-to-end live audit** (`POST http://localhost:3097/api/audit`) using Demo Pack 1 (`SaaS Contract vs. SLA`) and `.env.local` credentials:

- **SSE Stage Ordering:** `stage:ingest -> stage:understand -> answer -> stage:challenge -> stage:reconcile -> stage:validate -> complete` (`HTTP 200 OK`).
- **Heterogeneous Cross-Model Execution (`COMPLETE`):**
  - Generator: `mistral-small-3.2:free` (`16,145ms`, `fallback_used: false`)
  - Independent Verifier / Challenger: `claude-haiku-4.5:free` (`21,289ms`, `fallback_used: false`)
- **Upgraded Schema Parsed Live:**
  - `executive_finding`: Present and accurate (*"Three of four claims are directly supported by source documents; however, Claims 1 and 2 contain a material conflict regarding breach notification timelines (72 hours vs. 24 hours) that is explicitly resolved by precedence language in the Security & Data Addendum."*).
  - `supporting_quotes` & `counter_quotes`: Claim 1 (`72 hours...`) classified `PARTIALLY_SUPPORTED` with `1` supporting quote + `1` counter quote.
  - `stage2_challenge` & `what_would_change_conclusion`: Present and populated.
  - `resolved_precedences`: `1` (Security Addendum `"Notwithstanding"` precedence separated from unresolved `contradictions: []`).
  - `unresolved_questions`: `2` sharp questions surfaced (`'confirmation' vs 'discovering'` trigger nuance + missing formal HIPAA BAA).
- **Deterministic Evidence Integrity:** `7/7` proposed quotes verified against original source text (`0` rejected, `offset_mismatches: 0`).
- **Live Export Validation:**
  - `POST /api/export` (`md`): `200 OK`, includes `## Executive Finding` and `Stage 2 Challenge`.
  - `POST /api/export` (`json`): `200 OK`, `executive_finding` present, `is_precomputed_demo: false`.

---

## 2. Mock / Test Verified (`10` Files, `42/42` Tests Passing)

- `npm run typecheck` (`tsc --noEmit`): **PASS** (0 errors)
- `npm run lint` (`eslint .`): **PASS** (0 warnings/errors)
- `npm test` (`vitest run`): **PASS — 10 files, 42/42 tests passed**
  - Covers: fabricated quotes, wrong `doc_id`, invalid offsets, repeated passages, Unicode/whitespace normalization, PDF page boundaries, `DEGRADED` (`VERIFICATION_UNAVAILABLE`) on verifier failure, resolved precedence vs. genuine factual contradiction, SSE partial-chunk parsing & cancellation, and redesigned UI interactions (`Executive Finding`, `InvestigationRail`, `Inspect Model & Deterministic Trace`, `.txt` upload, `.md` export).
- `npm run build` (`next build`): **PASS** (`/` `14 kB` + all 6 API routes).

---

## 3. Blocked by Rate Limits / Not Tested

- **Blocked by Rate Limits:** `0` in this Phase 7 run (the single controlled live audit cleared both models without `429`).
- **Not Tested in Phase 7:**
  - Live browser click of `Run Live Investigation` inside Chromium on `http://localhost:3097` (live SSE was verified via HTTP against `http://localhost:3097/api/audit`; redesigned desktop `1280x800` & mobile `390x844` browser QA was verified on `http://localhost:3098` against precomputed demos).
  - Live UnoRouter `DEGRADED` path in this run (already observed live in Phase 4 and verified via mocked tests in `pipeline.test.ts` & `ProoflyWorkspace.test.tsx`).

---

## 4. Known Limitations
- Vercel production (`https://proofly-ivory.vercel.app/`) still runs the earlier commit (`4bbfab035efab6e07e9f137872762faf5f47e195`) until the redesign is committed, pushed, and redeployed.
- Public deployment intentionally has no `UNOROUTER_DEMO_API_KEY`; live audits require BYO UnoRouter key.
- `:free` tier rate limits (~1 RPM) can trigger `429` or `DEGRADED` on rapid back-to-back live audits.

---

## 5. Final Recommendation
**READY FOR DEPLOYMENT** — Commit the verified redesign changes, push to `nikkkx/proofly` (`main`), and let Vercel deploy the updated production build.
