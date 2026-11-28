# PROOFLY — Hackathon Submission Materials & Checklist

**Event:** Build Anything Hackathon 2026 (CircuitFeed; powered by UnoRouter, with Swiftalk)
**Official event page:** https://www.circuitfeed.tech/hackathon/build-with-unorouter
**Public GitHub repository:** https://github.com/nikkkx/proofly
**Live app:** https://proofly-ivory.vercel.app/
**Research checked:** November 28, 2026

> **Eligibility check:** The official event page states ages **18+**. The participant must personally meet the organizer's age requirement and any portal eligibility terms. Do not submit using another person's account or claim eligibility on someone else's behalf. If the participant is under 18, stop and ask the organizer whether an exception exists; none was found publicly.

## 1. Publicly verified event details

- The official public page describes a free, online build sprint to build an app, agent, or tool using the **UnoRouter API**.
- The official page's JSON-LD event metadata gives the closing time as **December 12, 2026, 11:59 PM +05:30 (IST)**. The page metadata also states ages 18+.
- The official public page advertises UnoRouter service credits: $100 / $50 / $25 for first/second/third place when there are at least 20 valid submissions; first place only for 5–19 valid submissions. This is event context, not a guarantee of award.
- A CircuitFeed-authored DEV announcement independently states the original-project-with-UnoRouter requirement and December 12 date, but does not state a time, video rules, fields, or judging rubric.
- **Not found in accessible public rules:** specific judging weights, required video, video duration/host/access, exact submission fields or character limits, team/originality disclosures, and required legal/AI/tool disclosures. Treat these as portal checks, not assumptions.

## 2. Copy-ready project materials

### Project title

PROOFLY — Evidence-First Document Audit

### Tagline

Don't just trust AI. See why it deserves your trust.

### Short description

PROOFLY audits a set of documents by turning an AI answer into evidence-linked claims, surfacing conflicts side by side, and marking unsupported gaps as unverified. UnoRouter powers its live two-model workflow; deterministic application code checks each cited quote against the supplied text.

### Long description

PROOFLY is an evidence-first workspace for reviewing a small collection of contracts, research documents, or technical specifications. It separates an answer into claims, shows the source passages used to support or challenge each claim, highlights conflicting passages across documents, and keeps missing evidence visible as `UNVERIFIED`.

In a live audit, UnoRouter routes a generator model and a different-family verifier model. After model review, PROOFLY's application code checks candidate quotations against the normalized source text and maps valid matches to character offsets. Quotes that fail the check are rejected; claims without verified evidence can be downgraded. People can inspect the original document passage and export a Markdown or JSON audit report.

The app also includes clearly labeled precomputed scenarios for a fast walkthrough. Those snapshots are not live model calls. PROOFLY checks whether a quotation appears in the supplied corpus; it does not establish that the source document is accurate or that an interpretation is legally or scientifically correct.

### Problem

Document summaries can hide which sentence supports a claim, smooth over contradictions between files, and sound certain when the supplied evidence is incomplete. Reviewers need a way to inspect the evidence and gaps behind an answer without treating a fluent response as proof.

### Solution

PROOFLY presents sources, a claim ledger, and audit insights together. It links claims and contradiction cards to exact source passages, uses explicit verdicts including `UNVERIFIED`, and applies a deterministic quote check after model interpretation. It is designed to help a person review evidence faster while keeping the source text visible.

### Innovation and differentiation

PROOFLY combines three parts in one review flow: (1) a generator and a different-family verifier routed through UnoRouter; (2) deterministic application code that checks citation text against the provided corpus and supplies character offsets; and (3) an audit-first interface that puts claims, source passages, contradictions, and uncertainty in view together. The code can verify that a quote exists in the provided text; it cannot prove that a model's interpretation is correct or that the underlying source is true.

### UnoRouter integration

In live mode, PROOFLY sends a generation request and an independent verification request through the UnoRouter OpenAI-compatible chat-completions API. The generator proposes an answer and atomic claims. A verifier configured from a different model family reviews the proposed claims against retrieved source chunks and returns structured evidence and possible contradictions. PROOFLY records model and fallback telemetry, then applies its own deterministic quote/offset checks before displaying final verdicts. Users can configure a key for a session; the public deployment currently has no server-side demo key. Selecting a precomputed scenario does not call UnoRouter.

### Architecture and technical explanation

The app is built with Next.js 15, TypeScript, and React 19. It ingests pasted text, Markdown, plain text, and text-based PDFs, normalizes and chunks source content with offsets, and retrieves relevant chunks with a custom multi-document BM25 retriever. In live mode, Next.js API routes stream stages while UnoRouter handles model requests. A separate deterministic validator matches candidate quotes to normalized document text, maps matches back to source offsets, and rejects invalid or ambiguous citations. The React workspace uses those offsets for click-to-highlight navigation and exports Markdown or JSON. Scanned/image-only PDFs are not OCR processed.

### Limitations and honesty statement

PROOFLY is a closed-corpus assistant: it only reviews the documents supplied to it and does not search the web or verify external facts. Exact or normalized quote matching confirms that cited text is present in the supplied corpus; it does not establish source authenticity, truth, or sound interpretation. Cross-model review can still miss errors or share biases. Retrieval is lexical BM25, so relevant passages with few shared words may rank poorly. Scanned PDFs have no OCR support. Live audits require a working UnoRouter key and are subject to provider/model availability and rate limits. The current public deployment has `demo_key_configured: false`; its precomputed demo works without a live inference call.

## 3. Links and status

- **Project:** https://proofly-ivory.vercel.app/
- **Source:** https://github.com/nikkkx/proofly
- **Demo video:** **PENDING USER RECORDING AND PORTAL VIDEO-RULE CHECK**
- **UnoRouter use:** Explain with the integration section above; do not claim the displayed precomputed scenario is a live UnoRouter run.
- **Current public repository head:** `4bbfab035efab6e07e9f137872762faf5f47e195` (verified with `git ls-remote` on Nov 28, 2026).

## 4. Public requirements versus portal items

| Item | Status | Evidence / next step |
|---|---|---|
| Build an original project using UnoRouter | Publicly stated | Official event page and CircuitFeed-authored announcement. Describe actual live integration accurately. |
| Age 18+ | Publicly stated | Official event page metadata. Participant must verify their own eligibility; no age claim is prepared. |
| Deadline | Publicly stated | Official event page metadata: Dec 12, 2026, 11:59 PM IST. Submit earlier to allow for portal problems. |
| Submission form fields and limits | Portal-only / unverified | Check after participant signs in; map the copy above into actual fields and observe limits. |
| Demo video required? | Unverified | Check portal. A recording plan is ready, but no recording exists. |
| Video length, host, access | Unverified | Do not assume YouTube, Loom, unlisted/public, or any duration cap. Follow portal wording. |
| Judging categories and weights | Unverified | No detailed rubric was visible publicly; record portal wording if shown. |
| Originality/team/AI disclosures and attestations | Unverified | Read every portal declaration. Participant must answer truthfully; do not infer or pre-check. |
| Privacy, terms, eligibility agreements | User action | Participant reviews and accepts any terms personally; final authorization/submission remains with participant. |

## 5. Verified project readiness

- [x] Public GitHub repo responds and is marked Public; remote `main` and `HEAD` resolve to the same commit above.
- [x] Production homepage responds `200`; current browser displays Demo 1, its `PRECOMPUTED DEMO` explanation, 3 source docs, 3 claim verdicts, and the 72h-vs-24h contradiction.
- [x] Production `/api/health` responds `200` and reports `demo_key_configured: false`.
- [x] Production `/api/demos` responds `200` and contains 3 demo packs.
- [x] README and architecture source describe precomputed versus live behavior and known limitations.
- [x] Existing production QA report documents broader UI/API QA; its reported live UnoRouter audit and production PDF upload remain untested.
- [ ] Run safe local documentation/repository checks after edits (Markdown content, whitespace/diff review, and existing relevant repo checks as authorized).

## 6. Remaining actions

- [ ] Participant checks age eligibility and portal terms personally.
- [ ] Participant logs into CircuitFeed, reviews form fields, limits, rubric, video requirements, and disclosures; do not enter or infer unknown details here.
- [ ] Participant records the demo using `docs/FINAL_DEMO_RECORDING_PLAN.md` if the portal requires or accepts a video; verify the resulting link/access according to portal rules.
- [ ] Participant reviews all claims, accepts any required attestations, and authorizes final submission.
- [ ] Submit before **December 12, 2026, 11:59 PM IST** (official page metadata; earlier is safer).

**No video was recorded, no portal form was submitted, no deployment was changed, and no API key or quota was used for this preparation.**
