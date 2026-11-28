# PROOFLY — Phase 3, Step 2 Report: Core Verification Engine

**Date:** 2026-11-28  
**Workspace:** `/home/nikk/.gemini/antigravity/scratch/proofly`  
**Status Summary:** Core Engine & 25/25 Unit/Integration Tests **PASS** | Live UnoRouter API **BLOCKED** (no key configured)

---

## 1. Implemented Components

| Component | File(s) | Responsibility |
| :--- | :--- | :--- |
| **Corpus Limits & Types** | `src/lib/proofly/limits.ts`, `src/lib/proofly/types.ts` | Enforces locked Phase 2 limits (`5` docs, `2 MB`/file, `40K` chars/doc, `100K` total chars, `1200`/`200` chunking) and canonical audit/claim/contradiction schemas. |
| **Document Ingestion** | `src/lib/proofly/ingest.ts`, `src/app/api/ingest/route.ts` | Parses `.txt`, `.md`, raw paste, and text-based `.pdf` (via `unpdf` per-page extraction); tracks SHA-256 identity, PDF `page_ranges`, and chunk offsets; rejects scanned PDFs (`< 50` chars/page), empty, oversized, or unsupported files. |
| **Multi-Doc BM25 Retrieval** | `src/lib/proofly/bm25.ts` | Lexical BM25 across all uploaded documents; enforces multi-doc coverage (`min 2` chunks/doc up to `12` total), deduplicates chunks, and explicitly surfaces retrieval limitations. |
| **Generator & Verifier Pipeline** | `src/lib/proofly/prompts.ts`, `src/lib/proofly/pipeline.ts` | Stage 1 (Generator) extracts atomic claims & uncertainty; Stage 2 (Independent Verifier, separate model family) audits claims & detects cross-source contradictions; falls back to `DEGRADED` (`VERIFICATION_UNAVAILABLE`) on Verifier JSON failure. |
| **Deterministic Quote & Offset Validator** | `src/lib/proofly/quote-validator.ts` | Non-LLM final authority: validates exact matches, whitespace/Unicode-normalized matches with character-index offset mapping (`normToOrigStart`/`normToOrigEnd`), chunk-hint disambiguation for repeated passages, PDF page-span resolution, and automatic claim downgrades / contradiction suppression. |

---

## 2. API Contracts Followed
- Implemented `POST /api/ingest` matching `docs/API_CONTRACTS.md` (supports `multipart/form-data` and `application/json`, returns `SourceDocument` with chunks, offsets, `page_ranges`, and structured `400`/`413`/`422` errors).
- `POST /api/audit` (SSE) and `POST /api/export` were intentionally **not** implemented in Step 2 per step boundaries.

---

## 3. Verification & Test Results

| Check | Exact Command | Result |
| :--- | :--- | :--- |
| **TypeScript** | `npm run typecheck` (`tsc --noEmit`) | **PASS** (0 errors) |
| **ESLint** | `npm run lint` (`eslint .`) | **PASS** (0 warnings/errors) |
| **Unit & Integration Tests** | `npm test` (`vitest run`) | **PASS — 5 files, 25/25 tests passed** |
| **Production Build** | `npm run build` (`next build`) | **PASS** (built `/`, `/api/health`, `/api/ingest`) |

### Test Breakdown (`25/25` Passed)
- `src/lib/unorouter/client.test.ts`: **8/8 passed** (client auth, `429` + `Retry-After`, timeout, rotation, JSON parse, redaction).
- `src/lib/proofly/ingest.test.ts`: **4/4 passed** (TXT/MD offset preservation, corpus limits, programmatic 2-page text PDF extraction + page boundaries, scanned/empty PDF rejection).
- `src/lib/proofly/bm25.test.ts`: **1/1 passed** (cross-doc coverage preventing long doc from crowding out short contradicting doc, deduplication, limitations).
- `src/lib/proofly/quote-validator.test.ts`: **10/10 passed** (exact quote, fabricated quote, partial vs spliced quote, repeated passage ambiguity vs chunk disambiguation, whitespace normalization + original offset preservation, Unicode normalization `“”` / `—` / `ﬁ`, claim downgrade on missing evidence, invalid `doc_id`, invalid claimed offsets, PDF page-boundary span).
- `src/lib/proofly/pipeline.test.ts`: **2/2 passed** (mocked end-to-end contradiction verification + fabricated quote downgrade + fake contradiction suppression; `DEGRADED` mode on invalid Verifier JSON).

---

## 4. Known Limitations & Live API Status
- **Live UnoRouter API Status:** **BLOCKED** — No `UNOROUTER_DEMO_API_KEY` or `UNOROUTER_API_KEY` is configured in `.env.local`; all pipeline tests in Step 2 ran against deterministic mocked `fetch` responses.
- **PDF Extraction Scope:** Tested against a minimal programmatic 2-page text PDF via `unpdf`. Complex multi-column, rotated, or table-heavy real-world PDFs have not yet been benchmarked and may produce disordered text streams.
- **Lexical BM25 Limitation:** BM25 does not match pure synonyms without shared keywords; `retrieval_limitations` surfaces this explicitly in every `AuditResult`.

---

## 5. Remaining Risks
1. **Live Model JSON Compliance (`U-003`):** Real `qwen3.8-27b:free` and `solar-mini-4:free` JSON adherence and latency under UnoRouter `:free` rate limits remain unverified until tested with a live key.
2. **Real-World PDF Edge Cases:** Multi-column PDFs in BYOD uploads may split sentences across columns; demo scenarios should use clean, tested text/Markdown/verified PDFs.
