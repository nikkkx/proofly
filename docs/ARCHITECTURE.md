# PROOFLY — System Architecture & Evidence Integrity

**Date:** 2026-11-28  
**Baseline:** `docs/PRD.md`, `docs/TECH_STACK_DECISION.md`

---

## 1. System Architecture Diagram

```mermaid
flowchart TB
    subgraph Client["Browser (Next.js React 3-Pane UI)"]
        UI_Sources["Left Pane: Sources & Passage Highlighter"]
        UI_Claims["Center Pane: Answer & Claims Ledger"]
        UI_Audit["Right Pane: Contradictions & Telemetry"]
        UI_State["Client Session State (Sources, Chunks, Audit Result)"]
    end

    subgraph Server["Next.js Server (Route Handlers — Stateless)"]
        API_Ingest["POST /api/ingest\n(Parse PDF/MD/TXT + Normalize + Chunk)"]
        API_Audit["POST /api/audit (SSE Stream)"]
        API_Models["GET /api/models\n(Cached UnoRouter /api/pricing)"]
        API_Export["POST /api/export\n(.md / .json formatter)"]

        subgraph Pipeline["Verification Pipeline"]
            Retriever["Multi-Doc Hybrid Retriever\n(BM25 + Optional Batched Embeddings)"]
            Router["UnoRouter Client\n(429 Backoff + Pool Rotation + Telemetry)"]
            Gen["Stage 1: Generator\n(Model Family A)"]
            Ver["Stage 2: Claim & Contradiction Verifier\n(Model Family B, Strict JSON)"]
            Det["Stage 3: Deterministic Quote & Offset Engine\n(Non-LLM Final Authority)"]
        end
    end

    Uno["UnoRouter API\nhttps://api.unorouter.com/v1"]

    Client <-->|"JSON / SSE"| Server
    API_Ingest --> UI_State
    API_Audit --> Retriever --> Gen --> Ver --> Det
    Gen <--> Router
    Ver <--> Router
    Retriever -.->|"Optional 1-batch embed"| Router
    Router <-->|"Bearer Auth (BYO or Demo Key)"| Uno
    Det -->|"SSE Events"| Client
```

---

## 2. Component Responsibilities

1. **Ingestion & Normalizer (`/api/ingest`):**
   - Accepts `.txt`, `.md`, text-based `.pdf` (via `unpdf`), or raw pasted text.
   - Normalizes line endings (`\r\n` -> `\n`), collapses rogue control chars, computes `sha256` content hash, and generates `1,200`-char overlapping chunks with exact `start_char` / `end_char` offsets.
   - Rejects image-only/scanned PDFs (`< 50` extracted chars per page on average) with a clear error.
2. **Multi-Doc Hybrid Retriever:**
   - Runs fast local BM25 scoring across all chunks.
   - Optionally runs a **single batched** `/v1/embeddings` call (`qwen3-embedding-8b:free`) if enabled; on any `429` or timeout, silently falls back to BM25-only (logged in telemetry).
   - Enforces **Multi-Doc Coverage:** Guarantees at least 2 top-scoring chunks from *each* uploaded source before filling remaining slots up to `K=12`.
3. **UnoRouter Client & Rate-Limit Router:**
   - Wraps `https://api.unorouter.com/v1/chat/completions`.
   - Enforces **Generator ≠ Verifier** model-family separation.
   - Handles HTTP `429`: reads `Retry-After` (if `<= 5s`, waits once; if `> 5s` or missing, immediately rotates to the next model in that role's fallback pool).
   - Records per-call telemetry: `model_id`, `role`, `latency_ms`, `fallback_used`, `tokens_used` (if returned).
4. **Stage 1 — Generator:**
   - Receives `question` + `top-K chunks` (labeled `[DOC_ID:CHUNK_ID]`).
   - Produces a concise, structured answer with inline chunk references.
5. **Stage 2 — Independent Verifier & Contradiction Auditor:**
   - Uses a **different model family** and receives *only* the Generator's answer text + the raw retrieved chunks (never Generator's internal reasoning).
   - Outputs strict JSON:
     - `claims[]`: atomic statement, initial verdict (`SUPPORTED | PARTIALLY_SUPPORTED | CONTRADICTED | UNVERIFIED`), `candidate_quotes[]` (`{ doc_id, quote_text }`), `rationale`, `missing_evidence_note`.
     - `contradictions[]`: `{ topic, side_a: { doc_id, quote_text, summary }, side_b: { doc_id, quote_text, summary }, explanation }`.
6. **Stage 3 — Deterministic Quote & Offset Engine (Final Authority):**
   - **Never trusts LLM-asserted citations.**
   - Validates every `candidate_quote` against the immutable normalized text of `doc_id`:
     1. Exact substring match -> returns exact `[start_char, end_char]`.
     2. Normalized match (lowercase, collapsed whitespace, smart-quotes -> ASCII quotes) -> maps back to original character offsets.
     3. **Veto Rule:** If a quote fails deterministic matching:
        - Quote is flagged `UNGROUNDED_QUOTE_REJECTED` and stripped from verified evidence.
        - If a `SUPPORTED` or `PARTIALLY_SUPPORTED` claim loses all verified quotes, it is **automatically downgraded to `UNVERIFIED`** with `downgrade_reason: "Quote failed deterministic source verification"`.
        - If a `Contradiction Card` fails deterministic quote verification on either side, the card is suppressed/flagged `UNVERIFIED_CONFLICT` so PROOFLY never displays a fabricated contradiction.

---

## 3. Data Flow & Temporary Storage / Deletion Strategy

- **Stateless Backend:** The Next.js server stores **zero** user documents, **zero** audit results, and **zero** user API keys on disk or in any database.
- **Session-Scoped Client State:** Uploaded sources, chunks, and audit results live in browser memory (React state / optional `sessionStorage` for refresh resilience) and are **automatically wiped when the tab closes** or when the user clicks **"Clear Workspace"**.
- **Server-Side Cache:** Only `GET /api/models` caches UnoRouter's public `/api/pricing` catalog in memory for 15 minutes.

---

## 4. Error, Retry & Timeout Handling

- **Per-Stage Timeouts:** Generator `25s`, Verifier `30s`, Embeddings `8s`.
- **Retry Policy:**
  - `429` / `502` / `503`: Rotate to next model in pool (max 2 rotations per stage).
  - Invalid Verifier JSON: 1 repair retry with fallback model; if still invalid, emit `verification_status: "DEGRADED"` and mark claims `VERIFICATION_UNAVAILABLE` (never `SUPPORTED`).
- **All Models Exhausted:** Emit SSE `error` event with `code: "RATE_LIMIT_EXHAUSTED"` and prompt user to either supply their own UnoRouter key or view a clearly badged `PRE-COMPUTED SNAPSHOT`.

---

## 5. Deployment Architecture

- **Host:** **Vercel** (single Next.js deployment, zero cold-start sleep, HTTPS, environment variable `UNOROUTER_DEMO_API_KEY` stored securely in Vercel project settings).
- **Function Duration:** Configure `export const maxDuration = 60;` on `/api/audit` so SSE streams complete cleanly without premature 10s serverless termination.
- **Fallback Host (if needed):** Railway / Render Node.js container with identical codebase.
