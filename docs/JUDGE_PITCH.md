# PROOFLY — Judge Pitch, Submission Copy & FAQ

Use the short answers as copy-ready drafts. Adjust to actual portal field names and character limits. Do not describe a precomputed snapshot as a live model run.

## 30-second pitch

When AI reviews a folder of documents, a fluent answer can hide where each claim came from, which sources disagree, and what the documents never answered. PROOFLY makes that review inspectable: it links claims and contradictions to exact passages, marks evidence gaps as unverified, and checks candidate quotes in deterministic application code. UnoRouter powers the separate generator and verifier calls in live mode. A precomputed walkthrough is available, but it is explicitly labeled and is not a live inference run.

## 60-second pitch

PROOFLY is an evidence-first document audit workspace. Instead of returning only a summary, it lays out the source documents, a claim ledger, and audit insights together. Reviewers can click a cited claim or either side of a contradiction to jump to its highlighted passage. Missing information stays visible as `UNVERIFIED`.

In live mode, PROOFLY uses UnoRouter to route a generator and a different-family verifier. Application code then checks each proposed quote against normalized source text and calculates offsets; failed or ambiguous matches are rejected before the final evidence view. This helps people inspect what the documents support without claiming that the documents themselves are true. The public site has a precomputed demo mode; live inference needs a user supplied UnoRouter key.

## Problem

Document review often leaves readers to guess whether a summary is grounded, whether two files conflict, and whether missing evidence was mistaken for a negative answer. A single fluent paragraph makes those checks hard to perform.

## Solution

PROOFLY presents sources, claims, and contradictions together. It provides passage-level navigation, explicit evidence verdicts, a deterministic citation check, and exportable Markdown or JSON reports. It supports a human reviewer; it does not replace professional judgment.

## What is technically distinctive

The design separates model interpretation from citation verification. In live mode, one model proposes claims and a different-family model reviews them through UnoRouter. A deterministic validator then checks quote text against the provided corpus and computes offsets. That check can confirm text presence, not factual truth or interpretation quality. The interface exposes both evidence and uncertainty instead of hiding them behind a chat response.

## Architecture in plain English

The Next.js and React app accepts pasted text, Markdown, plain text, and text-based PDFs. It normalizes and chunks content while preserving offsets, then uses multi-document BM25 retrieval to select relevant passages. Live requests go through the app's API routes to UnoRouter for generation and verification. The app's quote validator checks citation strings against source text and returns offsets for the UI's passage highlighting. The deployment also serves precomputed demo packs that can be explored without model calls.

## UnoRouter explanation

PROOFLY uses UnoRouter's OpenAI-compatible API in live audit mode. The generator and independent verifier are separate requests, configured to use distinct model families. The verifier receives proposed claims and source chunks; the deterministic quote validator runs afterward in application code. UnoRouter is the routing layer for those model requests, while final quote matching and offset mapping are local deterministic checks. The public deployment currently has no server-side UnoRouter demo key, so a live audit requires the user to supply a valid key. The precomputed demo does not make a live call.

## Limitations / honesty statement

PROOFLY works only on the sources supplied by the user. It does not search the web or establish that a source is authentic or factually correct. Quote verification confirms a match in provided text, not that the claim is properly interpreted. Different models can still make correlated mistakes. Lexical retrieval can rank synonym-heavy passages poorly. Scanned PDFs are not OCR processed. Live calls depend on a valid UnoRouter key, model availability, and applicable rate limits. The public demo's displayed model names identify a deterministic snapshot, not actual live model calls.

## Judge FAQ

### Is the demo currently calling models?

No. Selecting a sample scenario loads a `PRECOMPUTED DEMO` snapshot. Its provenance panel says `precomputed-demo` and `deterministic-snapshot`. Clicking **Run Live Audit** starts fresh UnoRouter inference, but the public deployment reports `demo_key_configured: false`, so a valid user-supplied key is needed.

### What does deterministic quote verification guarantee?

It checks that the cited quote can be matched to the provided source text and maps it to offsets. It does not guarantee that the source is true, that all relevant passages were retrieved, or that a model's conclusion is correct.

### How does this differ from a regular document chatbot?

PROOFLY is organized around review rather than just a conversational answer: claims, source passages, contradictions, uncertainty, and quote-check telemetry appear in one workspace, with links back to source text. Its live flow separates generation from verification and applies a code-based quote check after both.

### Why use two model families?

A separate verifier can question claims generated by the first model instead of asking one model to certify its own output. This may reduce some single-model blind spots, but it cannot eliminate shared errors or bias.

### Why use UnoRouter?

The workflow needs separately configurable model calls and uses UnoRouter's OpenAI-compatible API for those requests. The project relies on it as the model gateway; retrieval, quote matching, offset calculation, and UI behavior are implemented in the app.

### What happens if evidence is missing or verification fails?

Claims with no verified supporting quotation can remain or be downgraded to `UNVERIFIED`. If the independent verification stage fails, the live pipeline reports a degraded state rather than presenting the claim as fully verified.

### Does it support scanned PDFs or web search?

No. It currently handles text-based PDFs and user-supplied text/Markdown. It does not perform OCR or live web search.

### Can it guarantee legal, medical, or engineering correctness?

No. It is an evidence-navigation and document-comparison aid, not professional advice or a source of ground truth. Users should verify important conclusions themselves.

## Judge demonstration cues

- Start by explicitly identifying the screen as a **precomputed snapshot**.
- Show the MSA's 72-hour clause and the Security Addendum's 24-hour clause, then click Side A and Side B to reveal each source highlight.
- Show the HIPAA BAA claim marked `UNVERIFIED` and its missing-evidence note.
- Show the 5/5 quote check only as a precomputed snapshot statistic; explain that it means quotes matched the demo corpus.
- If time permits, switch to the engineering scenario and show the two seeded contradictions. State these are preloaded examples.
- Avoid saying that this walkthrough used live UnoRouter models. Do not claim hallucinations are eliminated, that all errors are caught, or that the tool proves source truth.
