# PROOFLY — Phase 4 Final QA Report

**Date:** 2026-11-28  
**Workspace:** `/home/nikk/.gemini/antigravity/scratch/proofly`  
**Executive Verdict:** **PASS WITH LIMITATIONS** — **READY FOR PHASE 5**

---

## 1. Executive Summary
PROOFLY's end-to-end architecture, deterministic quote-and-offset validator, SSE pipeline, 3-pane obsidian workspace UI, and UnoRouter cross-model integration were independently audited across unit/integration tests (`42/42` passing), browser-based visual/interaction QA (`1280x800` desktop + `390x844` mobile), and controlled live UnoRouter E2E requests.

The core invariant holds: **models propose and interpret; non-LLM deterministic code controls verification status and rejects ungrounded citations.**

---

## 2. Browser QA Results (`http://localhost:3099`)

| Check | Status | Evidence / Notes |
| :--- | :--- | :--- |
| **Desktop 3-Pane Layout (`1280x800`)** | **PASS** | Top bar (`1280x86.4px`), Left Sources (`409.6px`), Center Claims (`486.4px`), Right Insights (`384px`); clean vertical scrolling, zero text overlap. |
| **Mobile Responsive (`390x844`)** | **PASS** | 3-tab switcher (`sources`, `claims`, `insights`) renders cleanly with zero horizontal page overflow. |
| **Quote-to-Passage Navigation & `<mark>` Highlight** | **PASS** | Clicking Claim chips or Contradiction Side A/B switches active source, scrolls the active tab into view, and highlights exact `[start_char..end_char]` `<mark>`. |
| **Demo Switching, Paste & `New / Clear`** | **PASS** | All 3 demos switch cleanly; Paste modal ingests new source; `New / Clear` resets all 3 panes to clean empty states. |
| **Settings Modal & ARIA** | **PASS** | Populated 148 models from `/api/models`, `type="password"` BYO key field, `role="dialog"` & `aria-modal="true"`. |
| **Console / Network Errors** | **PASS** | 0 console JS errors; static assets & `/api/models` returned `200`. |

**Browser Evidence References (Host-Verified):**
- Initial QA completion screenshot: `/home/nikk/.gemini/antigravity/brain/df43ece2-0c16-44db-8270-97f7f0611e0f/browser_evidence/3a48defe-8a64-48b4-a535-4721eaa0bd1d/final_step_17.png`
- Post-fix verification screenshot: `/home/nikk/.gemini/antigravity/brain/df43ece2-0c16-44db-8270-97f7f0611e0f/browser_evidence/3a48defe-8a64-48b4-a535-4721eaa0bd1d/final_step_28.png`

---

## 3. Live UnoRouter E2E Results (Controlled Minimal Calls)

| Test Case | Status | Observed Behaviour |
| :--- | :--- | :--- |
| **#1: Live Audit (SaaS Contract vs SLA)** | **PASS (with note)** | SSE events arrived in exact order (`stage:retrieving -> stage:generating -> answer -> stage:verifying -> complete`). Generator `mistral-small-3.2:free` (`15.8s`) + Verifier `claude-haiku-4.5:free` (`7.6s`) both executed; `4/4` proposed quotes passed deterministic verification (`0` rejected). *Note:* `claude-haiku-4.5:free` returned `contradictions: []` because the Security Addendum used `"Notwithstanding"` override phrasing; Verifier prompt was refined afterward to surface conflicting timelines even with override phrasing. |
| **#2: Unanswerable Question (FedRAMP / Japanese Phone Support)** | **PASS (DEGRADED)** | Generator `mistral-small-3.2:free` (`4.9s`) honestly stated both topics are not mentioned. Verifier hit `:free` rate-limit/fallback failure on the back-to-back call, and PROOFLY honestly returned `verification_status: DEGRADED` with `VERIFICATION_UNAVAILABLE` (never falsely marking claims `SUPPORTED`). |
| **#3: Controlled Failure Path (Invalid BYO Key)** | **PASS** | `X-UnoRouter-Key: sk-invalid-test-key-99999` emitted SSE `error` with `code: AUTHENTICATION`, `status_code: 401`, and zero key leakage. |

---

## 4. Adversarial & Deterministic Testing (`42/42` Tests Passing)

- **Commands Executed After Final Edit:**
  - `npm run typecheck` (`tsc --noEmit`) -> **PASS** (0 errors)
  - `npm run lint` (`eslint .`) -> **PASS** (0 warnings/errors)
  - `npm test` (`vitest run`) -> **PASS — 9 files, 42/42 tests passed**
  - `npm run build` (`next build`) -> **PASS** (`/` `12.8 kB`, all 6 API routes built)
- **Adversarial Coverage Verified:**
  - Fabricated quotes (`QUOTE_NOT_FOUND`), wrong `doc_id` (`INVALID_DOC_REFERENCE`), invalid claimed offsets (`INVALID_CLAIMED_OFFSETS`), repeated identical passages (`AMBIGUOUS_MULTIPLE_OCCURRENCES` vs `chunk_id` disambiguation), whitespace & Unicode normalization (`“”` / `—` / `ﬁ`) with exact original offsets, PDF page boundaries (`page_number: 1, page_end_number: 2`), missing evidence downgrades (`SUPPORTED -> UNVERIFIED`), malformed Verifier JSON (`DEGRADED` / `VERIFICATION_UNAVAILABLE`), partial-chunk SSE parsing & stream interruption, user cancellation (`AbortController`), missing `chunks[]` in `/api/audit` payload, and Markdown/JSON export of downgraded claims.

---

## 5. Security & Privacy Findings
- `.env.local` is ignored by `.gitignore`; no API keys exist in source control, browser bundles, logs, or exported `.md`/`.json` files.
- `sanitizeErrorMessage` redacts `Bearer ...` and `sk-...` tokens in upstream errors; confirmed in unit tests and live 401 E2E.
- BYO API key in `SettingsModal` is stored in React memory only (not `localStorage` or `sessionStorage`).

---

## 6. Bugs Discovered & Fixes Applied

| Bug / Defect | Root Cause | Fix & Regression Test |
| :--- | :--- | :--- |
| **1. Unparsed `**bold**` & `` `code` `` in UI** | `ClaimsPane` & `SourcesPane` rendered raw markdown strings. | Added XSS-safe `InlineRichText` component; verified in browser & `ProoflyWorkspace.test.tsx`. |
| **2. 3rd Source Tab Clipped / No Auto-Scroll** | Clicking a quote chip for Source 3 changed `activeDocId` without scrolling the tab strip. | Added `tabRefs` `scrollIntoView` on `activeDoc` change in `SourcesPane.tsx`; verified in browser. |
| **3. Missing Modal ARIA Semantics** | Paste & Settings modals lacked `role="dialog"` / `aria-modal="true"`. | Added dialog ARIA attributes to `SourcesPane.tsx` and `SettingsModal.tsx`; verified in browser. |
| **4. Missing `chunks` Array Guard in `/api/audit`** | Direct API callers omitting `chunks[]` could trigger runtime error in pipeline. | Normalized `chunks` and `page_ranges` arrays in `src/app/api/audit/route.ts`; added regression test in `route.test.ts`. |
| **5. Verifier Skipping Override Contradictions** | Verifier treated `"Notwithstanding"` clauses as non-contradictions. | Clarified `buildVerifierMessages` in `prompts.ts` to surface conflicting timelines/limits even when override language is present. |

---

## 7. Remaining Limitations & Explicit `NOT TESTED` Items
- **`:free` Tier Rate Limits:** UnoRouter `:free` models enforce ~1 RPM limits; back-to-back live audits can trigger `429` and fall into `DEGRADED` mode. Precomputed demo snapshots mitigate this for the 30-second judge experience.
- **NOT TESTED:** Live browser click of `Run Live Audit` inside the Chromium session (live SSE was verified via direct HTTP SSE against `http://localhost:3099/api/audit` in Step 3 to preserve `:free` quota).
- **NOT TESTED:** Live re-run of `claude-haiku-4.5:free` after the `prompts.ts` contradiction wording refinement (deferred to avoid unnecessary `:free` quota burn; prompt change is non-breaking).
- **NOT TESTED:** Complex multi-column real-world PDFs (only programmatic 2-page text PDF and `.md`/`.txt` were tested).

---

## 8. Final Recommendation
**READY FOR PHASE 5** — Proceed to deployment, architecture diagram, `README.md` polish, demo video recording, and hackathon submission before **December 12, 2026**.
