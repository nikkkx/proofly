# PROOFLY

> *"Don't just trust AI. See why it deserves your trust."*

**PROOFLY** is an evidence-first **Cross-Model Evidence & Contradiction Auditor** built for the **Build Anything Hackathon 2026** (CircuitFeed × UnoRouter × Swiftalk).

---

## 1. What PROOFLY Is & The Problem It Solves

Standard AI assistants produce fluent answers from uploaded documents—but leave users guessing:
- *Which exact passage supports this sentence?*
- *Did two documents contradict each other while the AI smoothly blended them together?*
- *Is the AI inventing a citation or guessing when evidence is missing?*

PROOFLY replaces chat-style black boxes with an **Evidence Investigation Workspace** (`62%` Investigation Report | `38%` Source Passage Inspector) where **models propose and challenge, while deterministic application code controls verification status**.

---

## 2. Core Differentiator: Evidence-to-Decision Traceability

1. **Heterogeneous Cross-Model Auditing via UnoRouter:** Stage 1 (Generator, e.g., `mistral-small-3.2:free`) proposes an answer and atomic claims; Stage 2 (an *independent* model family, e.g., `claude-haiku-4.5:free`) audits those claims and detects cross-source contradictions.
2. **Deterministic Quote & Offset Guardrail (Non-LLM Authority):** Every proposed quote is verified in application code against the normalized source text with exact character offsets (`[start_char..end_char]`) and PDF page spans. If a quote is fabricated, ambiguous, or missing, it is rejected and the claim is automatically downgraded to `UNVERIFIED`.
3. **Explicit Contradiction Matrix:** Conflicting clauses across documents are surfaced side-by-side—never glossed over.
4. **Honest Uncertainty:** Unanswerable claims stay `UNVERIFIED`, and verifier failures surface as `VERIFICATION_UNAVAILABLE` (`DEGRADED` mode) rather than false `SUPPORTED` badges.

---

## 3. Key Features

- **30-Second Preloaded Demo Mode:** 3 one-click conflict scenarios clearly badged **`PRECOMPUTED DEMO`** (instant inspection without burning API quotas).
- **Live UnoRouter Investigation Mode:** Clearly badged **`LIVE UNOROUTER RUN`**, streaming 6 real backend stages (`ingest → understand → answer → challenge → reconcile → validate → complete`) with `429`/`403` pool fallback and BYO key support.
- **Claim-Centric Investigation Cards:** Executive Finding up front, Supporting vs. Counter-Evidence chips, *"What would change this conclusion?"*, and expandable Model & Deterministic Trace.
- **Multi-Source Ingestion:** `.txt`, `.md`, raw paste, and text-based `.pdf` (via `unpdf`), enforcing corpus limits (`5` docs, `2 MB`/file, `40K` chars/doc, `100K` total chars) and rejecting scanned/image-only PDFs cleanly.
- **Click-to-Highlight Navigation:** Clicking any claim quote chip or contradiction side auto-scrolls the Source Inspector to the exact highlighted `<mark>` passage.
- **Exportable Investigation Reports:** Download `.md` or `.json` reports preserving Executive Finding, verdicts, supporting/counter-evidence, character offsets, resolved precedences, unresolved questions, and snapshot vs. live provenance.

---

## 4. Architecture Overview

See the editable Mermaid diagram in [`docs/ARCHITECTURE_DIAGRAM.mmd`](docs/ARCHITECTURE_DIAGRAM.mmd):

```
User → Evidence Investigation UI → Ingestion → Chunking & Multi-Doc BM25 Retrieval
  → Stage 1: Generator (UnoRouter Family A)
  → Stage 2: Independent Challenger & Auditor (UnoRouter Family B)
  → Stage 3: Deterministic Quote & Offset Guard (Non-LLM Authority)
  → Executive Finding, Claims, Contradictions & Precedences → Source-Linked UI → Export (.md / .json)
```

---

## 5. Tech Stack

- **Framework:** Next.js 15 (App Router, TypeScript) + React 19
- **Styling & Icons:** Tailwind CSS v4 + Lucide React
- **AI Gateway:** UnoRouter OpenAI-compatible API (`/v1/chat/completions`, `/api/pricing`)
- **Document Processing:** `unpdf` (text PDFs) + custom deterministic BM25 & offset-mapped normalizer
- **Testing:** Vitest + React Testing Library + jsdom

---

## 6. Local Setup & UnoRouter Configuration

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables (keep secrets out of Git):**
   ```bash
   cp .env.example .env.local
   ```
   Edit `.env.local` and set `UNOROUTER_API_KEY=<your-key>` (or `UNOROUTER_DEMO_API_KEY=<your-key>`). You can also supply a session-only key in the UI via **UnoRouter Settings** (`X-UnoRouter-Key` header; held in memory only, never persisted).

3. **Run verification checks:**
   ```bash
   npm run typecheck
   npm run lint
   npm test
   npm run build
   ```

4. **Optional live UnoRouter smoke-test:**
   ```bash
   npm run smoke:unorouter
   ```

5. **Start the app:**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.

---

## 7. Demo Scenarios (`PRECOMPUTED DEMO` vs `LIVE`)

| Scenario | Conflict Planted | Unverified / Partial Gap |
| :--- | :--- | :--- |
| **1. SaaS Contract vs. SLA** | MSA 72h breach notice vs. Security Addendum 24h notice | 99.9% uptime excludes scheduled maintenance; HIPAA BAA missing (`UNVERIFIED`) |
| **2. Research Brief Conflict** | Press Release "zero failures" vs. Peer Review "12% failure rate in Cohort B" | Cohort C sample size undisclosed (`UNVERIFIED`) |
| **3. Engineering RFC vs. Runbook** | RFC 15-min token TTL vs. Runbook 24-hour TTL & conflicting rollback CLI | Multi-clause conflict across stale ops docs |

*Note: Clicking a scenario loads a deterministically validated `PRECOMPUTED DEMO` snapshot. Clicking **Run Live Investigation** executes live UnoRouter inference.*

---

## 8. Known Limitations

- **Closed-Corpus Only:** PROOFLY audits only user-supplied documents; it does not search the live web or verify real-world truth outside your sources.
- **Two Models Agreeing ≠ Ground Truth:** Cross-model verification reduces single-model blind spots, not shared training biases or false source documents.
- **No OCR:** Scanned/image-only PDFs are rejected with an actionable error.
- **Lexical BM25 Retrieval:** Synonyms without shared keywords may rank lower (surfaced in `Audit & Retrieval Notes`).
- **`:free` Tier Rate Limits:** UnoRouter `:free` models enforce ~1 RPM limits; back-to-back live audits can trigger `429` or `DEGRADED` (`VERIFICATION_UNAVAILABLE`) states.

---

## 9. Screenshots (Phase 4 Browser QA)
Genuine desktop and mobile screenshots were captured during Phase 4 browser QA (available in the session's browser evidence archive; add committed PNGs to `docs/screenshots/` before final GitHub push if desired).
