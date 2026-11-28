# PROOFLY — Phase 5B.4: Production QA & Deployment Closure Report

**Date:** 2026-11-28  
**Production URL:** `https://proofly-ivory.vercel.app/`  
**GitHub Repository:** `https://github.com/nikkkx/proofly`  
**Expected Commit:** `4bbfab035efab6e07e9f137872762faf5f47e195` (`main`)  
**Final Verdict:** **PRODUCTION READY**

---

## 1. Deployed Commit Verification

- **GitHub `origin/main` HEAD:** `4bbfab035efab6e07e9f137872762faf5f47e195` (single commit on `main`).
- **Commit Verification Note:** Public Vercel HTTP headers and `gh api repos/nikkkx/proofly/deployments` do not expose the deployed Git SHA directly (`sha: null`). Because `nikkkx/proofly` contains only the single `Initial PROOFLY release` commit (`4bbfab035efab6e07e9f137872762faf5f47e195`) and the live site matches all Phase 5A UI/API features, deployment of `4bbfab035efab6e07e9f137872762faf5f47e195` is strongly inferred (exact SHA header unavailable publicly).

---

## 2. Test-by-Test Verification Matrix

| Area | Check | Status | Observed Evidence |
| :--- | :--- | :--- | :--- |
| **1. Availability** | Homepage HTTP & redirects | **PASS** | `GET https://proofly-ivory.vercel.app/` -> `200 OK`, `location: null`. |
| **1. Availability** | Console / Runtime / Network errors | **PASS** | `0` console errors, `0` uncaught runtime errors, `0` failed requests (`9` initial requests `200 OK`; only `>=400` was intentional unauth `/api/audit` test returning `401`). |
| **2. Demo Scenarios** | Scenario 1: SaaS Contract vs SLA | **PASS** | 3 docs (`956` chars), `PRECOMPUTED DEMO` badge, 3 claims (`CONTRADICTED`, `PARTIALLY_SUPPORTED`, `UNVERIFIED`), 1 contradiction (`Data Breach Notification Timeline`), claim & Side A/B clicks highlight `<mark>` passages. |
| **2. Demo Scenarios** | Scenario 2: Research Brief Conflict | **PASS** | 2 docs (`368` chars), `PRECOMPUTED DEMO` badge, 2 claims, 1 contradiction (`Reliability & Failure Rate`), quote clicks highlight `<mark>`. |
| **2. Demo Scenarios** | Scenario 3: Engineering RFC vs Runbook | **PASS** | 2 docs (`399` chars), `PRECOMPUTED DEMO` badge, 2 claims (`CONTRADICTED` x2), 2 contradictions (`Access Token TTL`, `Rollback CLI Command`), inline `<code>` badges rendered cleanly, quote clicks highlight `<mark>`. |
| **3. Interactions** | `New / Clear` & Demo Switching | **PASS** | `New / Clear` resets to `Sources (0/5)`, clears question, disables `Run Live Audit`/`.md`/`.json`, removes `PRECOMPUTED DEMO` badge. |
| **3. Interactions** | `UnoRouter Settings` Modal | **PASS** | `role="dialog"`, 144 models populated in `gen-model` & `ver-model`, `#byo-key` is `type="password"`, closed cleanly without entering any key. |
| **3. Interactions** | `.md` & `.json` Exports | **PASS** | Both triggered `POST /api/export` (`200 OK`) and downloaded `proofly-audit-demo_saas_contract_sla.md` / `.json`. |
| **3. Interactions** | Missing-key `Run Live Audit` | **PASS** | Returned `401 MISSING_KEY`; UI displayed `[role="alert"]` with `Configure UnoRouter Key` button, zero crash/secrets. |
| **4. API Smoke** | `GET /api/health` | **PASS** | `200` `{"status":"ok","demo_key_configured":false,"unorouter_base_url":"https://api.unorouter.com/v1"}`. |
| **4. API Smoke** | `GET /api/models` | **PASS** | `200` (`catalog_source: "unorouter_live_pricing"`, `144` models, defaults `mistral-small-3.2:free`, `claude-haiku-4.5:free`). |
| **4. API Smoke** | `GET /api/demos` | **PASS** | `200` (`3` packs: `saas-contract-sla`, `research-brief-conflict`, `rfc-vs-runbook`). |
| **4. API Smoke** | `POST /api/audit` (no key) | **PASS** | `401` `{"error":{"code":"MISSING_KEY",...}}`. |
| **4. API Smoke** | `POST /api/ingest` (`smoke.txt`) | **PASS** | `200` (`doc_id: doc_a3d0ef728f`, `50` chars, `1` chunk). |
| **4. API Smoke** | `POST /api/export` (`md`) | **PASS** | `200` (`text/markdown; charset=utf-8`, `3093` bytes, includes `PRECOMPUTED DEMO`). |
| **5. Responsive** | Desktop `1280x800` | **PASS** | 3 panes (`409.6px` / `486.4px` / `384px`), `0` page horizontal overflow. |
| **5. Responsive** | Tablet `768x1024` | **PASS** | Cleanly switches to 3-tab mobile/tablet layout (`sources`, `claims`, `insights`), `0` overflow. |
| **5. Responsive** | Mobile `390x844` | **PASS** | 3-tab switcher toggles cleanly; clicking quote in `insights` auto-switches to `sources` with `<mark>` highlight; `0` overflow. |
| **6. Security** | No server key + clean client bundles | **PASS** | `demo_key_configured: false`; `7` deployed `/_next/static/chunks/*.js` files scanned -> `0` secret/env leaks; BYO key not persisted in `localStorage`/`sessionStorage`. |
| **Live BYO Audit** | Live UnoRouter call on prod URL | **NOT TESTED** | Intentionally **NOT TESTED** per Phase 5B.4 boundaries (no real API key entered/transmitted and no UnoRouter quota consumed). |
| **Live PDF Ingest** | `.pdf` upload on Vercel serverless | **NOT TESTED** | Only synthetic `.txt` upload was tested against production `/api/ingest` (`.pdf` extraction was tested locally in Vitest). |

---

## 3. Browser Evidence (Host-Verified)
- Browser subagent visited `https://proofly-ivory.vercel.app` with `blocked_origins: none`.
- Host-verified latest screenshot: `/home/nikk/.gemini/antigravity/brain/df43ece2-0c16-44db-8270-97f7f0611e0f/browser_evidence/20c10c47-a00b-4242-ab61-c519911d1096/final_step_25.png`
- Additional viewport captures archived by subagent (`step_3_shot_1_desktop_1280x800.png`, `step_23_shot_2_tablet_768x1024.png`, `step_25_shot_1..3_mobile_390x844_*.png`).

---

## 4. Defects & Fixes
- **Confirmed Blocking Defects:** `0`.
- **Code Changes / Redeploys Made:** `0` (no fixes required).
- *Minor visual notes observed (non-blocking):* At `1280x800`, 3+ source tabs scroll horizontally within the tab strip (auto-scrolls active tab on click), and long single-line question text scrolls horizontally inside the `<input>`.

---

## 5. Remaining Limitations
1. Public production URL runs in **Precomputed Demo + BYO Key** mode (`demo_key_configured: false`); live audits require users/judges to paste their own UnoRouter key in **UnoRouter Settings**.
2. Live `.pdf` parsing on Vercel serverless and live BYO-key SSE execution on `https://proofly-ivory.vercel.app/` remain **NOT TESTED** in production (verified locally in Phases 3–4).

---

## 6. Final Verdict: **PRODUCTION READY**
PROOFLY is live, verified, secure, and ready for demo video recording and CircuitFeed hackathon submission.
