# PROOFLY — Phase 7.5: Live Browser Acceptance Report

**Date:** 2026-11-28  
**Project:** `/home/nikk/.gemini/antigravity/scratch/proofly`  
**Local Server Tested:** `http://localhost:3096` (`npx next start -p 3096`, production build)  
**Final Recommendation:** **GO** — Ready to commit and push redesign to `nikkkx/proofly` (`main`)

---

## 1. Actual Browser-Tested Behavior (`http://localhost:3096`)

Verified via Chromium browser session (`BROWSER_HOST_FACTS`: `visited_origins: http://localhost:3096`, `blocked_origins: none`, `latest_screenshot: .../final_step_25.png`):

| Area | Check | Status | Observed Evidence |
| :--- | :--- | :--- | :--- |
| **A. First-Time Experience** | Homepage, Identity, Console & Network | **PASS** | Loaded `200 OK`; `PROOFLY` identity, tagline, and `Scenario Context` visible; `0` console errors, `0` failed initial requests (`9/9` `200`). |
| **B. Precomputed Demos** | Demos 1, 2, 3 + Highlighting | **PASS** | `PRECOMPUTED DEMO` badge visible; all 3 demos switched cleanly; Demo 1 Side B click switched Source Inspector to `Security & Data Addendum` and highlighted `<mark>`; Demo 3 Side B click highlighted `<mark>` in `Production Deployment Runbook`. |
| **C. Live Investigation** | 1 Controlled Live Run on Demo 1 | **PASS** | `POST /api/audit` `200 OK`; observed live 6-stage progression (`Ingest ✓`, `Understand ✓`, `Challenge` spinner); `LIVE UNOROUTER RUN` badge replaced `PRECOMPUTED DEMO`; Generator `mistral-small-3.2:free` (`19,635ms`) + Verifier `claude-haiku-4.5:free` (`12,270ms`); `6/6` quotes verified (`0` rejected, `0` downgraded); `Resolved Precedences (1)` surfaced; `Inspect Model & Deterministic Trace` expanded cleanly. |
| **D. Exports** | `.md` & `.json` on Live Result | **PASS** | Both returned `200 OK` on `POST /api/export` and downloaded `proofly-audit-aud_b2e7199066.md` and `.json`. |
| **E. Responsive QA** | `1280x800`, `768x1024`, `390x844` | **PASS** | Desktop `62%/38%` split (`0` overflow); Tablet `768px` 2-tab switcher (`0` overflow); Mobile `390x844` stacked input + button & 2-tab switcher (`0` overflow). |
| **F. Error Handling** | Invalid BYO Key (`sk-invalid-test-key-0000`) | **PASS** | Rendered `Investigation Error (AUTHENTICATION)` alert with `Configure UnoRouter Key` action, `0` crashes, and zero secret exposure in page text. |

---

## 2. API-Tested Behavior (Executed in Phase 7)
- `POST http://localhost:3097/api/audit` SSE stream (`ingest -> understand -> answer -> challenge -> reconcile -> validate -> complete`), `0` offset mismatches (`7/7` verified), and `POST /api/export` (`md` & `json`) verified in Phase 7 (`docs/PHASE_7_LIVE_VALIDATION_REPORT.md`).

---

## 3. Automated Tests & Build Checks (Executed After All Steps)

| Command | Result |
| :--- | :--- |
| `npm run typecheck` (`tsc --noEmit`) | **PASS** (0 errors) |
| `npm run lint` (`eslint .`) | **PASS** (0 warnings/errors) |
| `npm test` (`vitest run`) | **PASS — 10 files, 42/42 tests passed** |
| `npm run build` (`next build`) | **PASS** (`/` `14 kB`, all 6 API routes built) |

---

## 4. Not Tested in Phase 7.5
- Live browser `DEGRADED` state (verified via mocked Vitest tests in `ProoflyWorkspace.test.tsx` & `pipeline.test.ts`, and observed live via HTTP in Phase 4).
- Counter-evidence chip rendering on a *live* contradicted run in the browser (in Demo 1's live run, the model classified the `"Notwithstanding"` clause under `Resolved Precedences (1)` with `0` contradicted claims; `Counter-Evidence / Challenge` chips were browser-verified in Demo 1 `PRECOMPUTED DEMO`).

---

## 5. Final Recommendation: **GO**
All browser, live UnoRouter, responsive, export, error-handling, and automated regression gates passed with zero defects found. PROOFLY is ready to commit and push to `nikkkx/proofly` (`main`) for Vercel redeployment.
