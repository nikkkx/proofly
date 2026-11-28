# PROOFLY — Phase 5B.1: Deployment Preflight & Security Audit

**Date:** 2026-11-28  
**Project:** `/home/nikk/.gemini/antigravity/scratch/proofly`  
**Final Verdict:** **READY FOR DEPLOYMENT REVIEW**

---

## 1. Git Status & Repository Baseline

- **Git Repository State:** `NO_GIT_REPO_INITIALIZED` — No `.git` directory exists in `/home/nikk/.gemini/antigravity/scratch/proofly` yet (no remotes, no branches, no commit history).
- **`.gitignore` Verified:** Ignores `node_modules/`, `.next/`, `out/`, `build/`, `dist/`, `.env`, `.env.*` (with `!.env.example`), `*.log`, `coverage/`, `.DS_Store`, `*.tsbuildinfo`, `next-env.d.ts`, `tmp/`.
- **Karyvex Isolation:** `grep -rn "karyvex"` across `src/`, `scripts/`, `next.config.ts`, `package.json`, `.env.example` returned **0 matches**.

---

## 2. Secret & Privacy Audit (Redacted)

| Audit Check | Status | Findings |
| :--- | :--- | :--- |
| **Hardcoded Secrets Scan (`src/`, `scripts/`, `docs/`, `README.md`)** | **PASS** | Only synthetic test fixtures (`sk-[REDACTED]`, `Bearer [REDACTED]`) in `client.test.ts`, `route.test.ts`, and `PHASE_4_FINAL_QA_REPORT.md`. Zero real keys or private tokens in source or docs. |
| **`.env.local` Protection** | **PASS** | `.env.local` exists locally and is excluded by `.gitignore` (`.env.*`). Not inspected or printed. |
| **Browser Bundle Secret Check (`.next/static/`)** | **PASS** | `grep` for `UNOROUTER_API_KEY`, `UNOROUTER_DEMO_API_KEY`, `NEXT_PUBLIC_` in `.next/static/` returned **0 matches** (`CLEAN_CLIENT_BUNDLE`). |
| **Browser Storage (`localStorage` / `sessionStorage`)** | **PASS** | **0 occurrences** across `src/`. BYO key in `SettingsModal.tsx` lives in React component memory only and is transmitted via `X-UnoRouter-Key` header. |
| **Production Error Redaction** | **PASS** | `sanitizeErrorMessage()` in `src/lib/unorouter/errors.ts` redacts `Bearer ...` and `sk-...` tokens before surfacing SSE/API errors. |

---

## 3. Vercel Compatibility & Runtime Assessment

| Dimension | Assessment |
| :--- | :--- |
| **Framework Preset** | **Next.js 15.5** (`npm install`, `npm run build`, default `.next` output). Zero custom `next.config.ts` hacks needed. |
| **Node.js Runtime** | Compatible with Vercel Node.js 20.x / 22.x defaults. *(Note: Local CLI script `npm run smoke:unorouter` uses `--experimental-strip-types` requiring Node >=22.6 locally, which is not invoked during Vercel build/runtime.)* |
| **PDF Extraction (`unpdf` v2.2.3)** | Serverless-compatible ESM package (`cloudflare`/`serverless`/`workers` targets); `@napi-rs/canvas` is optional peer-only and not used for text extraction. |
| **API Route Runtime & Duration** | All 6 routes (`/api/audit`, `/api/demos`, `/api/export`, `/api/health`, `/api/ingest`, `/api/models`) run on Node.js runtime. `/api/audit` sets `export const maxDuration = 60;` for SSE streaming. |
| **SSE Streaming Constraint** | Vercel Hobby caps `maxDuration` at 60s. If an upstream `:free` model stalls and rotates across fallbacks, total wall time exceeding 60s will terminate the function; `sse-client.ts` catches this cleanly as `STREAM_INTERRUPTED`. |
| **No-Key Public Demo Behavior** | If `UNOROUTER_DEMO_API_KEY` / `UNOROUTER_API_KEY` is unset on Vercel: `/` still loads all 3 `PRECOMPUTED DEMO` scenarios in `< 1s`, `/api/health` reports `demo_key_configured: false`, and clicking **Run Live Audit** without a BYO key returns `401 MISSING_KEY` with a 1-click **"Configure UnoRouter Key"** link. |

### Vercel Environment Variable Configuration (Exact Names)

| Variable | Required? | Purpose |
| :--- | :--- | :--- |
| `UNOROUTER_DEMO_API_KEY` *(or `UNOROUTER_API_KEY`)* | **Optional** | Enables server-backed **Run Live Audit** for judges without a BYO key. If omitted, precomputed demos + BYO `X-UnoRouter-Key` still work. |
| `UNOROUTER_BASE_URL` | **Optional** | Defaults to `https://api.unorouter.com/v1`. |
| `UNOROUTER_GENERATOR_MODEL` | **Optional** | Defaults to `mistral-small-3.2:free`. |
| `UNOROUTER_VERIFIER_MODEL` | **Optional** | Defaults to `claude-haiku-4.5:free`. |

---

## 4. Proposed GitHub Commit Scope (Not Executed)

- **Should Be Tracked & Committed:**
  - `README.md`, `package.json`, `package-lock.json`, `.env.example`, `.gitignore`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `eslint.config.mjs`, `vitest.config.ts`
  - `src/**` (App Router pages, 6 API routes, UI components, core verification engine, UnoRouter client, and all 10 test suites)
  - `scripts/smoke-unorouter.ts`
  - `docs/**` (PRD, Architecture, Mermaid diagram, API Contracts, UI/UX Spec, Demo Script, Submission Checklist, Phase reports)
- **Must Remain Ignored (Verify Before `git add`):**
  - `.env.local` (contains local UnoRouter API key)
  - `.next/`, `node_modules/`, `next-env.d.ts`, `tsconfig.tsbuildinfo`
- **Sensitive / Unexpected Files Check:** None found outside `.env.local` (which is ignored).

---

## 5. Verification Results (Executed After All Edits)

| Check | Exact Command | Result |
| :--- | :--- | :--- |
| **TypeScript** | `npm run typecheck` (`tsc --noEmit`) | **PASS** (0 errors) |
| **ESLint** | `npm run lint` (`eslint .`) | **PASS** (0 warnings/errors) |
| **Full Test Suite** | `npm test` (`vitest run`) | **PASS — 10 files, 43/43 tests passed** |
| **Production Build** | `npm run build` (`next build`) | **PASS** (`/` `12.8 kB` + all 6 API routes built cleanly) |

---

## 6. Blockers, Limitations & Actions Requiring User Authorization

### Limitations
1. **Live Vercel Deployment & `unpdf` on Vercel Serverless:** `unpdf` text extraction passed in Vitest and `next build` succeeded, but live execution inside Vercel's deployed serverless container is not yet tested until Phase 5B.2 deployment.
2. **Public Server Demo Key Risk:** If you set `UNOROUTER_DEMO_API_KEY` on Vercel without an IP rate limiter, `:free` quotas (~1 RPM) can be shared across concurrent judges; the hybrid `PRECOMPUTED DEMO` + BYO `X-UnoRouter-Key` design handles this gracefully.

### Exact Actions Requiring User Authorization (Phase 5B.2)
1. Authorize `git init`, initial commit (after verifying `.env.local` is excluded), and `git push` to a public GitHub repository (provide or confirm repo URL/visibility).
2. Authorize **Vercel** deployment and decide whether to configure an optional `UNOROUTER_DEMO_API_KEY` in Vercel project environment variables or keep live runs BYO-key-only on the public URL.
3. Confirm CircuitFeed submission portal requirements (`U-004`) and record the 2–3 minute demo video using `docs/DEMO_SCRIPT.md`.
