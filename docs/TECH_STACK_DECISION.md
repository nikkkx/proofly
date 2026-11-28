# PROOFLY — Phase 2 Tech Stack & Architecture Decisions

**Date:** 2026-11-28  
**Baseline:** `docs/PRD.md` (v1.0), `docs/DECISION_LOG.md`

---

## 1. Stack Evaluation: Next.js Full-Stack vs. FastAPI + React/Vite

| Criterion | Next.js (App Router, TypeScript) | FastAPI (Python) + React/Vite |
| :--- | :--- | :--- |
| **Deployment & 30s Judge Hook** | Single deployment (Vercel / Node container). Zero cold-start sleep on Vercel; no CORS setup. | Two deployments (e.g., Vercel + Render). Free Python hosts often sleep 30–50s on cold start, breaking the 30s judge hook. |
| **Type Safety & Velocity (14 Days)** | Shared TypeScript schemas between API routes, Deterministic Quote Validator, and 3-pane UI. | Separate Pydantic + TypeScript types; manual sync overhead. |
| **Streaming & Progress UX** | Native `ReadableStream` SSE in Route Handlers; progressive UI updates per pipeline stage. | Good SSE support, but requires extra proxy/CORS handling across origins. |
| **PDF & Text Processing** | `unpdf` / `pdfjs-dist` (pure JS/TS, no native binary issues) + custom deterministic normalizer/BM25. | `pypdf` / `pymupdf` slightly stronger on complex layouts, but unnecessary since OCR/complex tables are out-of-scope (P2). |
| **Security (API Key Handling)** | Server-side Route Handlers proxy UnoRouter calls; optional demo key never touches browser bundle. | Same, via FastAPI backend. |

**Decision (`D-006`): Next.js (App Router, TypeScript) + Tailwind CSS + Lucide Icons.**  
*Trade-off accepted:* Node/JS PDF extraction is less tolerant of weird scanned/multi-column PDFs than PyMuPDF, which is acceptable because scanned PDFs are explicitly out-of-scope and we fail loudly with an actionable error when extracted text is near-empty.

---

## 2. Hosted Demo Key Strategy (`U-002`)

| Option | Pros | Cons |
| :--- | :--- | :--- |
| **A. Server-side Free Key Only** | Zero friction for judges. | UnoRouter `:free` models have ~1 RPM per model; concurrent judges will hit `429` quickly. |
| **B. BYO Key Only** | Zero rate-limit cost on host. | High friction; judges without a key ready cannot test anything. |
| **C. Hybrid: Pre-Computed Snapshot + Live UnoRouter Mode (Recommended)** | 1-click Demo Scenarios work in `< 1s` even if `:free` is throttled; **"Run Live via UnoRouter"** button executes real multi-model calls using either a rate-limited server demo key OR user's BYO key. | Must clearly badge `SNAPSHOT` vs `LIVE RUN` in the UI so we never mislead judges. |

**Decision (`D-007`): Hybrid Strategy.**  
- All 3 Demo Scenarios include a verified `PRE-COMPUTED SNAPSHOT` for instant `< 1s` inspection.
- Every Demo Scenario and all BYOD audits support **Live Execution** via:
  1. Optional server-side `UNOROUTER_DEMO_API_KEY` (protected by simple in-memory IP rate limit, e.g., 5 live audits/IP/hour), OR
  2. User-provided UnoRouter API key in the UI (`X-UnoRouter-Key` header, session-only, never stored).

---

## 3. Corpus & Document Limits (`U-005`)

To fit comfortably inside `:free` model context windows (lowest candidate: `qwen3.8-27b:free` at 65,536 tokens) and avoid `429` timeouts:

- **Max Sources per Audit:** `5` documents
- **Max File Size per Upload:** `2 MB` (raw file)
- **Max Extracted Characters per Source:** `40,000` chars (~10,000 tokens)
- **Max Total Corpus Characters per Audit:** `100,000` chars (~25,000 tokens)
- **Chunk Size:** `1,200` characters with `200`-character overlap (preserving exact character offsets)
- **Top-K Retrieval Budget:** Up to `12` chunks total across all sources, guaranteeing **at least 2 top chunks per uploaded source** (multi-doc coverage rule so a long document cannot crowd out a short contradicting document).

---

## 4. UnoRouter Model Selection & Fallback Strategy (`U-003`)

Verified from `GET https://api.unorouter.com/api/pricing` on `2026-11-28`:

| Role | Primary Model (Verified `:free`) | Context Window | Structured Outputs | Fallback Pool (Different Families) |
| :--- | :--- | :--- | :--- | :--- |
| **Generator (Stage 1)** | `qwen3.8-27b:free` (Qwen) | 65,536 | `true` | `qwen3.8-flash:free` (1M ctx) → `mistral-small-3.2:free` (128K) |
| **Verifier & Contradiction Auditor (Stage 2)** | `solar-mini-4:free` (Upstage) | 524,300 | `true` | `gemma-4-26b:free` (262K) → `nemotron-3.5-super-vl:free` (1M) |
| **Embeddings (Optional Hybrid)** | `qwen3-embedding-8b:free` | 40,960 | N/A | Local BM25-only fallback (zero API calls, zero `429` risk) |

*Note on Assumptions:* While `/api/pricing` confirms `supportsResponseFormat: true` and `structured_outputs` support, live uptime and actual JSON adherence under load require a live API key smoke-test in early Phase 3 (`U-003`).
