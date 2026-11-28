# PROOFLY — Hackathon Submission Checklist (Build Anything Hackathon 2026)

**Deadline:** December 12, 2026 (23:59 IST)  
**Event:** Build Anything Hackathon 2026 (CircuitFeed × UnoRouter × Swiftalk)  
**Official URL:** `https://www.circuitfeed.tech/hackathon/build-with-unorouter`

---

## 1. Submission Copy (Ready to Paste)

- **Project Name:** PROOFLY
- **Tagline:** Don't just trust AI. See why it deserves your trust.
- **Short Description:** An evidence-first Cross-Model Evidence & Contradiction Auditor powered by UnoRouter. Models propose and interpret; deterministic application code validates every quote and controls verification status.
- **Problem & Solution:** Standard AI document tools produce fluent summaries that hide cross-document contradictions, blur citations, and guess when evidence is missing. PROOFLY uses UnoRouter to orchestrate two distinct model families (Generator vs. Independent Verifier) followed by a non-LLM Deterministic Quote & Offset Guardrail, presenting results in a 3-pane audit workspace with click-to-highlight passage navigation and explicit contradiction cards.
- **Unique Innovation:**
  1. **Cross-Model Adversarial Verification via UnoRouter** (heterogeneous model families, not single-model self-check).
  2. **Deterministic Quote & Offset Authority** (non-LLM substring/Unicode-normalized validator with veto power that downgrades ungrounded claims to `UNVERIFIED`).
  3. **Audit-First 3-Pane UX** (Sources + Passage Highlighter | Claims Ledger | Contradiction Matrix & Telemetry).
- **Tech Stack:** Next.js 15 (App Router, TypeScript), React 19, Tailwind CSS v4, UnoRouter API (`/v1/chat/completions`, `/api/pricing`), `unpdf`, custom multi-doc BM25 retriever, Vitest + React Testing Library.

---

## 2. Manual Confirmation Needed (CircuitFeed Portal)
- [ ] Log into `circuitfeed.tech/hackathon/build-with-unorouter` and confirm exact submission form fields, video length cap, and any unpublished rubric weights (`U-004`).

---

## 3. GitHub & Deployment Readiness
- [ ] Initialize Git repository inside `/home/nikk/.gemini/antigravity/scratch/proofly` (if not yet initialized) and verify `.gitignore` excludes `.env.local`, `.next/`, `node_modules/`.
- [ ] Run `git status` and `grep -rn "sk-" .` (excluding tests) to confirm **zero secrets** in tracked files.
- [ ] Push to a public GitHub repository.
- [ ] Deploy to **Vercel** (set `UNOROUTER_DEMO_API_KEY` optionally in Vercel Environment Variables if providing a rate-limited live demo key, or rely on `PRECOMPUTED DEMO` + BYO `X-UnoRouter-Key`).
- [ ] Verify live deployed URL loads in `< 1s` and Demo Scenarios #1–#3 + `.md`/`.json` export work on production URL.

---

## 4. Demo Video & Screenshots Checklist
- [ ] Record 2–3 minute walkthrough following `docs/DEMO_SCRIPT.md` (1080p, crisp audio, zoom in on `<mark>` highlights and Contradiction Cards).
- [ ] Capture clean PNG screenshots of:
  1. Desktop 3-Pane Workspace (Demo 1 with Contradiction Card + `<mark>` highlight)
  2. Demo 3 (`Engineering RFC vs. Runbook`)
  3. Mobile 3-tab view
- [ ] Upload demo video (YouTube unlisted / Loom / platform-accepted host) and verify link is public/accessible to judges.

---

## 5. Privacy, Security & Final Checks
- [ ] Confirm `.env.local` is NOT committed.
- [ ] Confirm no Karyvex references, databases, or protected data exist anywhere in the repo.
- [ ] Confirm `README.md` clearly distinguishes `PRECOMPUTED DEMO` snapshots from `LIVE UNOROUTER RUN`s.
- [ ] Submit all links (Live URL, GitHub Repo, Video URL, Description) on CircuitFeed before **December 12, 2026**.
