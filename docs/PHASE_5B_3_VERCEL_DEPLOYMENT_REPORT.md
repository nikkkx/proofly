# PROOFLY — Phase 5B.3: Vercel Production Deployment Report

**Date:** 2026-11-28  
**Project:** `/home/nikk/.gemini/antigravity/scratch/proofly`  
**GitHub Repository:** `https://github.com/nikkkx/proofly`  
**Expected Git Commit:** `4bbfab035efab6e07e9f137872762faf5f47e195` (`main`)

---

## 1. Deployment Status: **BLOCKED (Vercel Authentication Required)**

- **Production URL:** *Not yet deployed*
- **Deployed Git Commit:** *None yet* (local & GitHub `origin/main` verified at `4bbfab035efab6e07e9f137872762faf5f47e195`)
- **Blocker Observed in Step 1 Preflight:**
  1. `.vercel/` project link does not exist (`VERCEL_DIR=NONE`).
  2. Vercel CLI is not installed (`which: no vercel`) and no Vercel auth configuration directory exists (`~/.vercel`, `~/.local/share/com.vercel.cli`, `~/.config/vercel` absent).
  3. Deployment requires interactive Vercel authentication (`vercel login`) or importing `nikkkx/proofly` in the Vercel web dashboard.

---

## 2. Preflight Checks Completed

| Check | Status | Observed Output |
| :--- | :--- | :--- |
| **GitHub Remote (`origin`)** | **PASS** | `https://github.com/nikkkx/proofly.git` |
| **Local `main` HEAD** | **PASS** | `4bbfab035efab6e07e9f137872762faf5f47e195` |
| **Existing `.vercel` Link** | **PASS (None)** | `VERCEL_DIR=NONE` (no unrelated project linked) |
| **Vercel CLI & Auth** | **BLOCKED** | Vercel CLI absent and unauthenticated |

---

## 3. Target Environment Configuration (Ready for Deploy)

- **Framework Preset:** Next.js (`npm install`, `npm run build`)
- **Git Branch:** `main`
- **`UNOROUTER_DEMO_API_KEY`:** Intentionally **NOT configured** (public demo uses `PRECOMPUTED DEMO` snapshots; live audits require user BYO UnoRouter key via `X-UnoRouter-Key`).

---

## 4. Security Observations
- No shared UnoRouter API key will be placed in Vercel environment variables.
- `.env.local` remains local-only and excluded from Git (`4bbfab035efab6e07e9f137872762faf5f47e195`).

---

## 5. Known Limitations & Explicit `NOT TESTED` Items
All Step 3 production smoke tests are currently **NOT TESTED** (blocked on Vercel deployment & live URL):
- Homepage load on public Vercel URL
- All 3 precomputed demos & demo switching on production URL
- `GET /api/health` (`demo_key_configured: false`)
- `GET /api/models` and `GET /api/demos`
- `POST /api/audit` returning safe `401 MISSING_KEY` without a key
- Production bundle & response header secret checks

---

## 6. How to Unblock (User Action Required)
Choose either option:
1. **Vercel Web Dashboard (Fastest — ~30s):** Open `https://vercel.com/new`, import `nikkkx/proofly` (`main` branch, Next.js defaults, **no** env vars needed), click **Deploy**, and share the generated `https://*.vercel.app` URL so Step 3 smoke tests can run immediately.
2. **Vercel CLI:** Run `npx vercel login` in your terminal to complete browser authentication, then reply here to proceed with `npx vercel --prod`.
