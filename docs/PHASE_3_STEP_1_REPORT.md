# PROOFLY — Phase 3, Step 1 Report: Safe Scaffold & UnoRouter Smoke-Test

**Date:** 2026-11-28  
**Workspace:** `/home/nikk/.gemini/antigravity/scratch/proofly`  
**Status Summary:** Scaffold & Client Unit Tests **PASS** | Live UnoRouter Smoke-Test **BLOCKED** (no API key configured in `.env.local` or environment)

---

## 1. Deliverables & Files Created

- **Scaffold & Config:**
  - `package.json` (Next.js 15 App Router, React 19, TypeScript 5, Tailwind CSS v4, Vitest, ESLint)
  - `.env.example`, `.gitignore` (ignores `.env`, `.env.*` except `!.env.example`, `.next/`, `node_modules/`, `tmp/`)
  - `README.md`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `eslint.config.mjs`, `vitest.config.ts`
  - Minimal App Router shell: `src/app/layout.tsx`, `src/app/globals.css`, `src/app/page.tsx`, `src/app/api/health/route.ts`
- **Server-Side UnoRouter Client Foundation:**
  - `src/lib/unorouter/types.ts`
  - `src/lib/unorouter/errors.ts` (error classification + secret redaction)
  - `src/lib/unorouter/models.ts` (approved heterogeneous fallback pools)
  - `src/lib/unorouter/client.ts` (`UnoRouterClient` with timeout, `Retry-After`-aware `429` handling, bounded pool rotation, structured JSON helper, server-only guard)
  - `src/lib/unorouter/client.test.ts` (8 mocked unit tests)
- **Live Smoke-Test Runner:**
  - `scripts/smoke-unorouter.ts`

---

## 2. Verification Matrix (PASS / FAIL / BLOCKED / NOT TESTED)

| Check | Status | Exact Command | Result |
| :--- | :--- | :--- | :--- |
| **TypeScript Check** | **PASS** | `npm run typecheck` (`tsc --noEmit`) | Exited `0`, 0 errors. |
| **ESLint** | **PASS** | `npm run lint` (`eslint .`) | Exited `0`, 0 warnings/errors. |
| **UnoRouter Client Unit Tests** | **PASS** | `npm test` (`vitest run`) | `8/8` tests passed (`client.test.ts` — missing key, 401 auth classification, secret redaction, short `Retry-After` wait, long `Retry-After` rotation, timeout rotation, structured JSON parse/reject). |
| **Production Build** | **PASS** | `npm run build` (`next build`) | Exited `0`; built `/` and `/api/health`. |
| **Live UnoRouter Smoke-Test** | **BLOCKED** | `npm run smoke:unorouter` | `SMOKE_TEST_STATUS=BLOCKED` — No `UNOROUTER_DEMO_API_KEY` or `UNOROUTER_API_KEY` configured in `.env.local` or shell environment. |
| **Live Rate-Limit (429) Observation** | **NOT TESTED** | — | Blocked by missing live key (and intentionally not forced to avoid exhausting free-tier quotas). |
| **Git Status & Secret Check** | **PASS (N/A)** | `git status -s` + `ls -la` | Workspace is not initialized as a git repo (`NOT_A_GIT_REPO`); `.gitignore` is in place and no `.env.local` or secrets exist on disk. |

---

## 3. Model IDs Configured vs. Tested

| Role | Primary Model ID | Fallback Pool | Live Test Status |
| :--- | :--- | :--- | :--- |
| **Generator** | `qwen3.8-27b:free` | `qwen3.8-flash:free`, `mistral-small-3.2:free` | **BLOCKED** (no live key) — pool verified in `client.test.ts` via mocked `fetch`. |
| **Verifier** | `solar-mini-4:free` | `gemma-4-26b:free`, `nemotron-3.5-super-vl:free` | **BLOCKED** (no live key) — pool verified in `client.test.ts` via mocked `fetch`. |

---

## 4. Unresolved Risks

1. **Live Model Availability & JSON Compliance (`U-003`):** `qwen3.8-27b:free` and `solar-mini-4:free` are listed in UnoRouter's `/api/pricing` catalog with `supportsResponseFormat: true`, but live upstream uptime, latency, and strict JSON adherence remain unverified until `npm run smoke:unorouter` is executed with a valid `.env.local` key.
2. **Real `429` Header Format:** `parseRetryAfterMs` handles numeric seconds and HTTP dates, but exact upstream `429` payload/header behavior from UnoRouter `:free` tiers is not yet observed live.
3. **esbuild Postinstall Script Notice:** During `npm install`, `esbuild@0.28.2` postinstall script was blocked by npm's `allowScripts` policy; Vitest still ran and passed `8/8` tests cleanly, and `next build` succeeded.
