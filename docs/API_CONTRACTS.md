# PROOFLY — API Contracts

**Date:** 2026-11-28  
**Base Path:** `/api` (Next.js App Router Route Handlers)  
**Auth Header (Optional BYO Key):** `X-UnoRouter-Key: <user_key>` (never logged or persisted)

---

## 1. `GET /api/health`
Returns service readiness and whether a server-side demo key is configured (boolean only, never the key).

**Response `200 OK`:**
```json
{
  "status": "ok",
  "demo_key_configured": true,
  "unorouter_base_url": "https://api.unorouter.com/v1"
}
```

---

## 2. `GET /api/models`
Fetches and caches (15 min TTL) UnoRouter's public `GET https://api.unorouter.com/api/pricing` catalog, filtered to text-capable chat models with `supportsResponseFormat: true` (plus embedding models).

**Response `200 OK`:**
```json
{
  "cached_at": "2026-11-28T10:15:00Z",
  "default_generator": "qwen3.8-27b:free",
  "default_verifier": "solar-mini-4:free",
  "models": [
    {
      "id": "solar-mini-4:free",
      "family": "upstage",
      "is_free": true,
      "context_window": 524300,
      "supports_structured_outputs": true
    }
  ]
}
```

---

## 3. `POST /api/ingest`
Parses uploaded `.txt`, `.md`, or text-based `.pdf` (or raw text) into normalized text and offset-tracked chunks.

**Request (`multipart/form-data` or `application/json`):**
- `file` (optional, max 2 MB) OR `raw_text` (string)
- `title` (string, required)

**Response `200 OK`:**
```json
{
  "doc_id": "doc_a1b2c3",
  "title": "Master Services Agreement.pdf",
  "sha256": "e3b0c442...",
  "char_count": 14280,
  "page_count": 4,
  "normalized_text": "...",
  "chunks": [
    {
      "chunk_id": "doc_a1b2c3_c0",
      "doc_id": "doc_a1b2c3",
      "start_char": 0,
      "end_char": 1200,
      "page_number": 1,
      "text": "..."
    }
  ]
}
```

**Error `422 Unprocessable Entity` (Scanned PDF / Empty / Over Limit):**
```json
{
  "error": {
    "code": "SCANNED_PDF_UNSUPPORTED",
    "message": "This PDF appears to be scanned or image-only (< 50 chars/page). Please paste text or upload a text-based PDF/Markdown."
  }
}
```

---

## 4. `POST /api/audit` (Server-Sent Events `text/event-stream`)
Executes Retrieval -> Stage 1 (Generator) -> Stage 2 (Verifier & Contradiction Auditor) -> Stage 3 (Deterministic Quote Validator).

**Request (`application/json`):**
```json
{
  "question": "What are the data breach notification timelines and uptime guarantees?",
  "sources": [
    {
      "doc_id": "doc_a1b2c3",
      "title": "Master Services Agreement",
      "normalized_text": "...",
      "chunks": []
    }
  ],
  "config": {
    "generator_model": "qwen3.8-27b:free",
    "verifier_model": "solar-mini-4:free",
    "use_embeddings": false
  }
}
```

**SSE Event Stream:**
1. `event: stage` -> `{"stage": "retrieving", "message": "Selecting multi-document evidence chunks..."}`
2. `event: stage` -> `{"stage": "generating", "model": "qwen3.8-27b:free"}`
3. `event: answer` -> `{"answer_markdown": "...", "generator_model": "qwen3.8-27b:free", "latency_ms": 2140}`
4. `event: stage` -> `{"stage": "verifying", "model": "solar-mini-4:free"}`
5. `event: complete` -> Full `AuditResult` payload:
```json
{
  "audit_id": "aud_9f8e7d",
  "run_mode": "LIVE",
  "verification_status": "COMPLETE",
  "claims": [
    {
      "claim_id": "clm_1",
      "text": "Vendor must notify Customer of a data breach within 72 hours.",
      "verdict": "CONTRADICTED",
      "original_llm_verdict": "CONTRADICTED",
      "downgraded": false,
      "rationale": "MSA Section 8.2 states 72 hours, whereas Security Addendum Section 4.1 states 24 hours.",
      "missing_evidence_note": null,
      "evidence": [
        {
          "doc_id": "doc_1",
          "doc_title": "Master Services Agreement",
          "quote_text": "notify Customer within seventy-two (72) hours",
          "start_char": 4120,
          "end_char": 4166,
          "quote_verified": true
        }
      ],
      "rejected_quotes_count": 0
    }
  ],
  "contradictions": [
    {
      "contradiction_id": "con_1",
      "topic": "Data Breach Notification Window",
      "side_a": { "doc_id": "doc_1", "doc_title": "MSA", "quote_text": "...", "start_char": 4120, "end_char": 4166 },
      "side_b": { "doc_id": "doc_2", "doc_title": "Security Addendum", "quote_text": "...", "start_char": 980, "end_char": 1030 },
      "explanation": "MSA specifies 72 hours while the Security Addendum mandates 24 hours."
    }
  ],
  "telemetry": {
    "generator": { "model": "qwen3.8-27b:free", "latency_ms": 2140, "fallback_used": false },
    "verifier": { "model": "solar-mini-4:free", "latency_ms": 2890, "fallback_used": false },
    "deterministic_checks": { "total_quotes": 5, "verified_quotes": 5, "rejected_quotes": 0 }
  }
}
```
6. `event: error` (on fatal failure) -> `{"code": "RATE_LIMIT_EXHAUSTED", "message": "..."}`

---

## 5. `POST /api/export`
Formats an `AuditResult` into downloadable Markdown (`.md`) or structured `.json`.
