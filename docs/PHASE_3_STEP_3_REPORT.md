# PROOFLY — Phase 3, Step 3 Report: Live Verification, API Layer & Demo Packs

**Date:** 2026-11-28  
**Workspace:** `/home/nikk/.gemini/antigravity/scratch/proofly`

---

## PART A — Live UnoRouter Integration Verification

| Check | Status | Details (No Secrets Exposed) |
| :--- | :--- | :--- |
| **`.env.local` Key Presence** | **PASS** | `KEY_PRESENT=true` verified without printing key value. |
| **Authorized Model Catalog (`GET /v1/models`)** | **PASS** | HTTP `200 OK`; `160` `:free` models authorized on account. |
| **Generator Live Completion (`mistral-small-3.2:free`)** | **PASS** | `npm run smoke:unorouter` -> `PASS Generator (mistral-small-3.2:free): latency=1633ms`. |
| **Verifier Live Structured JSON (`claude-haiku-4.5:free`)** | **PASS** | `npm run smoke:unorouter` -> `PASS Verifier (claude-haiku-4.5:free): status=VERIFIED, latency=5323ms`. |
| **Timeout Classification (`1ms`)** | **PASS** | `PASS Timeout classification: TIMEOUT`. |
| **Observed `403` & `429` Upstream Behaviour** | **PASS (Observed)** | Observed real `403 consent_required` on `gemma-4-26b:free` and `429` rate limits on back-to-back `:free` calls (`qwen3.8-flash:free`, `solar-mini-4:free`, `claude-haiku-4.5:free`). Updated `UnoRouterClient` to distinguish `401 AUTHENTICATION` (stop) from `403 MODEL_ACCESS_DENIED` (rotate to next model in pool). |

---

## PART B — Step 2 Regression Validation

| Check | Exact Command | Result |
| :--- | :--- | :--- |
| **TypeScript** | `npm run typecheck` (`tsc --noEmit`) | **PASS** (0 errors) |
| **ESLint** | `npm run lint` (`eslint .`) | **PASS** (0 warnings/errors) |
| **All Unit & Integration Tests** | `npm test` (`vitest run`) | **PASS** (`7` files, `32/32` tests passed, including all `10/10` deterministic quote-validator tests) |
| **Production Build** | `npm run build` (`next build`) | **PASS** (all 6 API routes + `/` built cleanly) |

---

## PART C — Phase 3 Step 3 Implementation

| Component | File(s) | Status |
| :--- | :--- | :--- |
| **`POST /api/audit` (SSE)** | `src/app/api/audit/route.ts`, `src/lib/proofly/pipeline.ts` | **PASS** — Streams ordered `stage` (`retrieving`, `generating`), `answer`, `stage` (`verifying`), `complete` / `error`; supports `X-UnoRouter-Key` BYO header, safe abort cancellation, key redaction, and `DEGRADED` status on verifier failure. |
| **`POST /api/export`** | `src/app/api/export/route.ts`, `src/lib/proofly/export.ts` | **PASS** — Exports `.md` and `.json` preserving verdicts, exact verified quotes + offsets, downgrade notes, retrieval limitations, and `PRECOMPUTED DEMO (SNAPSHOT)` vs `LIVE` distinction. |
| **`GET /api/models`** | `src/app/api/models/route.ts` | **PASS** — 15-min cached UnoRouter `/api/pricing` catalog filtered to structured-output text models, with static fallback pool and zero credential exposure. |
| **3 Demo Packs + Validated Snapshots** | `src/lib/proofly/demo-packs.ts`, `src/app/api/demos/route.ts` | **PASS** — `saas-contract-sla`, `research-brief-conflict`, and `rfc-vs-runbook`; every quote in every `PRECOMPUTED DEMO` snapshot is deterministically validated via `validateCandidateQuote()`. |

### Step 3 New Tests (`6` new tests, `32/32` total passing)
- `src/app/api/audit/route.test.ts` (**4/4 PASS**): invalid request `400`, missing API key `401`, ordered SSE event stream (`stage -> stage -> answer -> stage -> complete`), and API key redaction on `401` error.
- `src/lib/proofly/demo-packs.test.ts` (**2/2 PASS**): all 3 demo packs + deterministic quote/offset verification + `PRECOMPUTED DEMO` labeling, plus Markdown/JSON export and `/api/export` route verification.

---

## NOT TESTED / Remaining Risks
- **End-to-End Live Multi-Model `/api/audit` SSE Call Against Real UnoRouter:** Individual Generator (`mistral-small-3.2:free`) and Verifier (`claude-haiku-4.5:free`) models passed live smoke-tests, while `/api/audit` SSE route was tested with mocked `fetch` to avoid burning `:free` RPM limits during CI. Full browser + live SSE verification will be executed in Phase 4.
- **3-Pane Workspace UI:** Intentionally **NOT BUILT** in Step 3 per boundaries (scheduled for Phase 3, Step 4).
