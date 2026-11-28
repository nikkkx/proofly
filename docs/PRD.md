# PROOFLY — Product Requirements Document (PRD)
**Version:** 1.0 (Phase 1 — Product Definition)  
**Date:** 2026-11-28  
**Event:** Build Anything Hackathon 2026 (CircuitFeed × UnoRouter × Swiftalk)  
**Submission Deadline:** December 12, 2026 (23:59 IST)  
**Positioning:** Cross-Model Evidence & Contradiction Auditor  
**Tagline:** *"Don't just trust AI. See why it deserves your trust."*

---

## 1. Target Users & Core Problems

PROOFLY is built for users who make decisions from **multiple, potentially conflicting text sources** where a fluent AI summary is actively dangerous if it hides uncertainty or glosses over contradictions.

### Primary Persona: Decision-Critical Analyst / Knowledge Worker
- **Who:** Legal/compliance reviewers, policy analysts, technical leads, researchers, and founders comparing multiple documents (contracts vs. SLAs, policy drafts vs. regulations, tech specs vs. release notes, multi-paper findings).
- **Core Problems:**
  1. **Citation Blindness:** Standard AI chats give fluent answers without showing *which exact passage* supports *which specific sentence*.
  2. **Silent Conflict Smoothing:** When Document A says "30-day SLA" and Document B says "14-day SLA," typical AI assistants either pick one silently or hedge vaguely instead of surfacing the contradiction.
  3. **Single-Model Echo Chamber:** Asking one LLM to "verify its own answer" suffers from self-confirmation bias.
  4. **False Confidence:** AI rarely says *"The provided documents do not contain enough evidence to verify this claim."*

### Secondary Persona: Hackathon Judge / Technical Evaluator (First 30-Second User)
- **Who:** CircuitFeed / UnoRouter / Swiftalk judges evaluating dozens of submissions in 2–3 minutes each.
- **Core Problems:**
  1. No patience for creating accounts, finding test PDFs, or configuring API keys before seeing value.
  2. Need immediate proof that **UnoRouter** is deeply integrated as a core architectural advantage—not just a swapped `base_url`.

---

## 2. Exact MVP User Journey

### Path A: Instant 30-Second Judge / Evaluator Journey (Zero Friction)
1. **Land on Workspace:** User sees a clean 3-pane Audit Workspace with a top bar showing `"Demo Mode Active"` and **3 Preloaded Conflict Packs**.
2. **1-Click Scenario Launch:** User clicks a scenario (e.g., *"SaaS Vendor Contract vs. Security Addendum"*).
3. **Live or Replay Audit Execution:**
   - **Stage 1 (Answer Generation):** Generator model (via UnoRouter) produces a structured answer to the preset audit question.
   - **Stage 2 (Cross-Model Verification):** A *different* model family (Verifier via UnoRouter) decomposes the answer into atomic claims and audits each against raw source chunks.
   - **Stage 3 (Deterministic Quote Guardrail):** Backend code verifies that every cited quote exists verbatim in the source text and binds exact character offsets.
   - *(Note: If live UnoRouter rate-limits or no key is configured in public demo, user can either enter their own UnoRouter key or view a clearly labeled cached/recorded run—never pretending a cached run is live.)*
4. **Interactive Inspection:**
   - User clicks any claim badge (`SUPPORTED`, `PARTIALLY_SUPPORTED`, `CONTRADICTED`, `UNVERIFIED`).
   - Left pane **auto-scrolls and highlights** the exact verbatim passage in the source document.
   - Right pane shows **Contradiction Cards** (Source A quote vs. Source B quote) and **UnoRouter Telemetry** (which models ran, latency, fallback events).
5. **Export:** User clicks `Export Audit Report` -> downloads clean `.md` or `.json` report.

### Path B: Bring Your Own Documents & Question (BYOD)
1. **Add Sources:** User uploads `.txt`, `.md`, or text-based `.pdf` files, or pastes raw text blocks (up to MVP corpus limits) and names each source.
2. **Ask / Define Audit Task:** User enters a question or decision prompt (e.g., *"Are there any conflicting termination terms or hidden liabilities across these 3 docs?"*).
3. **Configure UnoRouter Models (Optional):** User can keep the default heterogeneous pair (e.g., Generator: `qwen3.8-27b:free`, Verifier: `solar-mini-4:free`) or pick any model from UnoRouter's `/api/pricing` catalog using their UnoRouter API key.
4. **Run Audit:** System executes Retrieval -> Generation -> Cross-Model Verification -> Deterministic Quote Check -> Contradiction Detection.
5. **Review & Export:** Same 3-pane interactive audit inspection and export.

---

## 3. Three Compelling Demonstration Scenarios

Each demo pack is intentionally crafted with **planted, realistic, verifiable ground-truth** (supported facts, subtle contradictions, and unanswerable gaps):

| # | Scenario Title | Sources Included | Audit Question | What It Proves |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **SaaS Vendor Contract vs. SLA & Security Addendum** | 1. Master Services Agreement<br>2. Service Level Agreement (SLA)<br>3. Security & Data Addendum | *"What are our data breach notification timelines, uptime guarantees, and termination rights?"* | Catches a **hard contradiction** (MSA says 72h breach notice; Security Addendum says 24h), **partial support** (99.9% uptime excludes scheduled maintenance), and **unverified claim** (HIPAA BAA coverage not mentioned anywhere). |
| **2** | **Clinical / Tech Research Brief Conflict** | 1. Internal Benchmark Report (v1)<br>2. External Peer Review Notes<br>3. Press Release Summary | *"Does the new treatment/model outperform the baseline across all cohorts with zero side effects?"* | Catches **cherry-picking / contradiction** between Press Release ("zero failures") and Peer Review ("12% failure rate in Cohort B"), plus **honest uncertainty** where sample size is missing. |
| **3** | **Engineering RFC vs. Production Runbook** | 1. Auth Migration RFC<br>2. Incident Postmortem #42<br>3. Production Deployment Runbook | *"Is token rotation backward-compatible, and what is the rollback procedure?"* | Catches **stale runbook contradiction** (RFC mandates 15-min TTL; Runbook still lists 24-hour TTL and a deprecated rollback command). |

---

## 4. Feature Prioritisation (P0 / P1 / P2)

### P0 — Must-Have for Hackathon Submission (MVP Core)
- **P0.1:** Multi-source text ingestion (`.txt`, `.md`, text-based `.pdf`, raw paste) with document IDs & chunking.
- **P0.2:** Hybrid retrieval (keyword/BM25 + UnoRouter embeddings where available, with graceful keyword-only fallback).
- **P0.3:** UnoRouter Multi-Model Client with **heterogeneous model pairing** (Generator ≠ Verifier family), `429` exponential backoff, and model-pool rotation.
- **P0.4:** Cross-Model Verification Pipeline (atomic claim decomposition + claim verdict classification: `SUPPORTED`, `PARTIALLY_SUPPORTED`, `CONTRADICTED`, `UNVERIFIED`).
- **P0.5:** Deterministic Quote-Validation Engine (non-LLM code verifying verbatim substring/normalized match + character offsets; downgrades ungrounded quotes).
- **P0.6:** Explicit Contradiction Detector (surfaces conflicting passages side-by-side with exact source references).
- **P0.7:** 3-Pane Audit Workspace UI (Sources + Passage Highlighter | Claims & Verdict Ledger | Contradiction Matrix + UnoRouter Telemetry).
- **P0.8:** 3 Preloaded 1-Click Demo Scenarios + Honest Uncertainty / Limitation Banner.
- **P0.9:** Audit Report Export (Markdown + JSON).

### P1 — High-Value Polish (If Schedule Permits on Days 10–12)
- **P1.1:** Interactive Visual Evidence Map (clickable node/edge view linking Claims <-> Source Passages <-> Contradictions).
- **P1.2:** Live Model Selector populated dynamically from UnoRouter `GET /api/pricing`.
- **P1.3:** Side-by-side Diff / Comparison mode between two different Verifier models on the same answer.

### P2 — Post-Hackathon / Nice-to-Have
- **P2.1:** Scanned PDF OCR support.
- **P2.2:** Persistent user workspaces / accounts / cloud database.
- **P2.3:** Batch document folder upload (50+ files) & team collaboration.

---

## 5. Functional & Non-Functional Requirements

### Functional Requirements
- **FR1:** System MUST separate **answer generation** and **claim verification** into distinct pipeline stages using different model families via UnoRouter.
- **FR2:** Every claim in the Audit Ledger MUST carry one of exactly 4 statuses: `SUPPORTED`, `PARTIALLY_SUPPORTED`, `CONTRADICTED`, or `UNVERIFIED`.
- **FR3:** Every `SUPPORTED`, `PARTIALLY_SUPPORTED`, or `CONTRADICTED` claim MUST link to at least one verbatim passage validated by deterministic code.
- **FR4:** System MUST never invent citations; if a model outputs a quote not found in the corpus, the deterministic guardrail MUST strip/flag it and downgrade the claim to `UNVERIFIED` (or `QUOTE_MISMATCH`).
- **FR5:** System MUST display UnoRouter model provenance per stage (Generator model ID, Verifier model ID, fallback triggered if any, latency).
- **FR6:** Users MUST be able to supply their own UnoRouter API key at runtime (held in session/memory or `.env`, never committed to source control).

### Non-Functional Requirements
- **NFR1 (Standalone Independence):** Zero dependency on Karyvex databases, services, source code, or protected data.
- **NFR2 (Security):** API keys must never be logged, committed to git, or exposed in client-side bundles if server-proxied.
- **NFR3 (Responsiveness):** Progressive UI feedback during multi-stage pipeline (streaming or step-by-step status updates so the user never stares at a frozen spinner).
- **NFR4 (Honesty):** UI must explicitly state that PROOFLY reduces single-model blind spots and verifies against *supplied* documents—it does **not** guarantee absolute real-world truth or eliminate all hallucinations.
- **NFR5 (Reproducibility):** Clean `README.md`, `.env.example`, and single-command local startup.

---

## 6. Acceptance Criteria for Every P0 Feature

| P0 ID | Feature | Acceptance Criteria (Pass/Fail) |
| :--- | :--- | :--- |
| **P0.1** | Source Ingestion | User can add >= 2 sources via paste, `.txt`, `.md`, or text `.pdf`. Empty/corrupt/scanned-image-only PDFs return a clear actionable error (not silent empty text). Each chunk retains `doc_id`, `doc_title`, `chunk_id`, `start_offset`, `end_offset`. |
| **P0.2** | Hybrid Retrieval | Given a query, system retrieves top-K relevant chunks across *all* uploaded documents (ensuring multi-doc coverage so one long doc doesn't crowd out a short contradicting doc). |
| **P0.3** | UnoRouter Client | Uses `https://api.unorouter.com/v1` with Bearer auth. Generator and Verifier use distinct model IDs from different families. On HTTP `429`, client respects `Retry-After` or rotates to a fallback model in the pool, logging the event in telemetry. |
| **P0.4** | Cross-Model Verification | Generator output is decomposed into atomic claims. Verifier outputs structured JSON with verdict (`SUPPORTED` / `PARTIALLY_SUPPORTED` / `CONTRADICTED` / `UNVERIFIED`), rationale, and candidate quotes. If Verifier JSON fails schema validation, system retries once or marks verification degraded. |
| **P0.5** | Deterministic Quote Check | Non-LLM code normalizes whitespace/punctuation and verifies each candidate quote exists in the cited `doc_id`. If not found: quote is rejected, `quote_verified = false`, and claim cannot be marked `SUPPORTED`. |
| **P0.6** | Contradiction Detector | When two sources contain conflicting statements on the same entity/metric/rule, system creates a Contradiction Card showing `Source A (verbatim quote)` vs `Source B (verbatim quote)` and a neutral explanation. Never fabricates a contradiction when sources agree. |
| **P0.7** | 3-Pane Audit UI | Clicking a claim in the Center pane highlights and scrolls to the exact source passage in the Left pane. Contradictions and Telemetry are inspectable in the Right pane/panel without losing context. |
| **P0.8** | 3 Demo Scenarios | All 3 demo packs load in < 1 second, run cleanly, and reliably surface their planted contradictions and unverified gaps. |
| **P0.9** | Export Report | Clicking Export downloads a valid `.md` or `.json` file containing question, sources, all claims, verdicts, verified quotes, contradictions, and model provenance. |

---

## 7. Cross-Model Verification Workflow

```
[User Sources] ──► [Chunker + Offset Indexer] ──► [Multi-Doc Retriever]
                                                          │
                                                          ▼
[Question] ────────────────────────────────► [Stage 1: Generator Model (UnoRouter)]
                                                          │ (Answer + Candidate Refs)
                                                          ▼
                                             [Stage 2: Atomic Claim Extractor +
                                              Independent Verifier Model (Different Family)]
                                                          │ (Verdicts + Candidate Quotes)
                                                          ▼
                                             [Stage 3: Deterministic Quote & Offset Validator]
                                              (Non-LLM Code Authority — strips ungrounded quotes)
                                                          │
                                                          ▼
                                             [Stage 4: Contradiction Matrix & Audit Report UI]
```

**Critical Epistemic Principle:**
- **Two models agreeing does NOT prove real-world truth.** Both models can share training biases, or the user-supplied documents themselves may be factually wrong.
- Cross-model verification only provides **independent adversarial scrutiny** against *the supplied corpus*.
- **Verification authority** is strictly separated from generation:
  1. Generator cannot self-certify its own claims.
  2. Verifier only sees the claims + raw source chunks (not the Generator's chain-of-thought).
  3. **Deterministic code** has final veto power over whether a quote actually exists in a document.

---

## 8. Evidence Provenance & Deterministic Quote-Validation Requirements

- **Immutable Source Store:** Raw normalized text of each uploaded/pasted source is stored in session state with a unique `doc_id` and SHA-256 content hash.
- **Chunk Provenance:** Every chunk records `{ chunk_id, doc_id, start_char, end_char, page_number? }`.
- **Deterministic Validation Algorithm (MVP):**
  1. Exact substring match against `doc_id` raw text.
  2. Fallback: Whitespace/unicode-normalized substring match (maps back to original `start_char..end_char`).
  3. **Reject / Downgrade Rule:** If no deterministic match exists, the citation is marked `UNGROUNDED_QUOTE_REJECTED`, never displayed as a verified source quote, and the claim is downgraded to `UNVERIFIED` (with an explicit warning to the user).

---

## 9. Failure States, Uncertainty Handling & Rate-Limit Behaviour

| Failure / Edge Case | Expected System Behaviour |
| :--- | :--- |
| **UnoRouter `429 Too Many Requests`** | Read `Retry-After` if present; automatically rotate to next healthy model in the configured `:free` pool (up to N retries); surface rotation transparently in Telemetry UI. |
| **All Models Rate-Limited / API Down** | Display clear, honest error banner ("Live UnoRouter capacity reached"); offer user to paste their own UnoRouter key or inspect pre-recorded demo output (clearly labeled `CACHED DEMO RUN — NOT LIVE`). |
| **Insufficient / Missing Evidence** | Claim marked `UNVERIFIED`; UI explains *what evidence is missing* rather than guessing. |
| **Ambiguous / Partial Evidence** | Claim marked `PARTIALLY_SUPPORTED`; UI specifies which part is supported and which part is extrapolated. |
| **Verifier Outputs Invalid JSON** | Retry once with stricter repair prompt / fallback model; if still invalid, mark claims as `VERIFICATION_UNAVAILABLE` (never silently mark them `SUPPORTED`). |
| **Scanned / Image-Only PDF** | Detect near-zero extracted characters per page -> reject with clear message: *"This PDF appears to be scanned/image-only. Please paste text or upload a text-based PDF/Markdown."* |

---

## 10. Explicit Out-of-Scope Features (MVP)

To protect quality and hit the **December 12, 2026** deadline:
- No user authentication, login walls, or persistent cloud database.
- No live web search / URL scraping (closed-corpus verification only).
- No OCR for scanned PDFs, images, audio, or video.
- No Karyvex integration, shared state, or internal service calls.
- No multi-user real-time collaboration or complex RBAC.
- No claim that PROOFLY "eliminates hallucinations."

---

## 11. Demo Success Criteria (Top-3 Bar)

1. **< 30-Second Hook:** A judge opens the live URL, clicks Scenario #1, and within 30 seconds sees a contradiction caught, a false/unsupported gap flagged as `UNVERIFIED`, and a clickable quote highlighted in the source doc.
2. **Undeniable UnoRouter Value:** Judge clearly sees **2+ distinct model families** collaborating/auditing via a single UnoRouter integration, with live model provenance and graceful rate-limit handling.
3. **Zero Fake Claims:** Every single quote shown as "Verified" is 100% present in the source text, and when asked an unanswerable question during live testing, PROOFLY honestly says `UNVERIFIED`.
4. **Submission Completeness:** Live deployed URL + clean GitHub repo + Architecture diagram + crisp 2–3 min demo video submitted before **Dec 12, 2026**.
