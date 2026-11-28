# PROOFLY — Demo Recording Plan (Target: 2:30)

**Live app:** https://proofly-ivory.vercel.app/
**Recording status:** Not recorded. This is a plan only.
**Portal video rules:** Not publicly verified. Check the signed-in submission portal for whether a video is required, length limit, accepted host/file type, and access settings before recording/uploading.

## Recording truth conditions

- Demo 1 and Demo 3 load as **precomputed snapshots**. The page explicitly says they are not live model calls.
- The production health endpoint reports `demo_key_configured: false`. A live audit requires a valid key provided by the user in the UI; do not enter or expose a key for this recording plan.
- Refer to the `5 / 5` quote count as a deterministic check on the snapshot corpus. Do not imply that this proves the document contents are true or the interpretations are correct.
- The current UI has no extra confirmation step needed to explain the precomputed/live distinction. Keep the badge and explanatory text visible when practical.

## Before recording

- Check the CircuitFeed portal requirements and tailor the runtime/host to those rules. If no video is requested, use this plan as a practice pitch rather than uploading an unsolicited video.
- Open the live site and select **1. SaaS Contract vs. SLA**. Confirm the `PRECOMPUTED DEMO` badge and explanation are visible.
- Use a clean browser view at 100% zoom; choose a resolution that keeps all three panes legible. Hide bookmarks and unrelated tabs if convenient.
- Confirm the exact clause text and controls listed below still appear, since the production UI can change.
- Do a short microphone level check. Do not show settings, credentials, inboxes, or unrelated private browser content.

## Timed walkthrough and narration

### 0:00–0:22 — Problem and product

**Show:** Header, `PRECOMPUTED DEMO` badge, Scenario Context, 6-Stage Investigation Rail, and Executive Finding card.

**Say:** “When AI summarizes a folder of contracts or technical documents, it can be hard to tell which sentence backs each claim, whether two files disagree, or where evidence is missing. PROOFLY is an Evidence Investigation workspace designed to make those checks visible: an Executive Finding up front, Claim Investigation Cards in the middle, and the original Source Inspector on the right.”

### 0:22–0:43 — Set expectations and orient the viewer

**Show:** The `PRECOMPUTED DEMO` notice, the 6-Stage Investigation Rail (`Ingest → Understand → Challenge → Reconcile → Validate → Conclude`), and the `Run Live Investigation` button.

**Say:** “This screen is a precomputed demo snapshot, not a live model run. On the left is the Evidence Investigation report—separating Supporting Evidence from Counter-Evidence—and on the right is the Source Inspector. Live investigations use UnoRouter when a user supplies a key.”

### 0:43–1:22 — Show an actual contradiction and source navigation

**Show:** The `Data Breach Notification Timeline` card. Click **Side A: Master Services Agreement (MSA)**, then **Side B: Security & Data Addendum**, pausing briefly on each highlighted passage.

**Say:** “The MSA allows 72 hours after confirmation, while the Security and Data Addendum says 24 hours after discovery. PROOFLY keeps both passages visible instead of blending the two timelines. Clicking each side jumps back to its exact highlighted source text, so the reviewer can inspect the wording and context.”

### 1:22–1:52 — Show a gap, progressive trace, and the quote guardrail

**Show:** The `UNVERIFIED` HIPAA BAA claim (`What would change this conclusion`), then click **Inspect Model & Deterministic Trace** on a claim card to expand Generator Proposal -> Independent Challenge -> Deterministic Quote Guard.

**Say:** “The supplied documents do not mention HIPAA BAA coverage, so this claim stays unverified and tells the reviewer what evidence would change the conclusion. Expanding the trace shows what Stage 1 proposed, what an independent model challenged, and what our non-LLM deterministic code verified character-by-character. A valid quote match confirms text presence, not that a conclusion is true.”

### 1:52–2:18 — Show a second scenario and export

**Show:** Click **3. Engineering RFC vs. Runbook**. Briefly show the two contradiction cards and, if time permits, click `.md` export. Avoid opening downloaded content containing unrelated local files; the export is generated from the visible demo.

**Say:** “The same review layout also comes with an engineering example: a token lifetime mismatch and conflicting rollback instructions. These are seeded demo cases. Reports can be exported as Markdown or JSON so the evidence trail can be reviewed outside the workspace.”

### 2:18–2:30 — Close with limits

**Show:** Leave the contradiction or source-highlight view visible.

**Say:** “PROOFLY helps people inspect the evidence in documents they provide. It does not browse the web or prove that those documents are correct. Its goal is to make support, conflict, and missing evidence easier for a human to check.”

## Shorter 90-second option

Use the opening in 15 seconds, the contradiction and two highlight clicks in 35 seconds, the unverified claim and quote-check explanation in 25 seconds, and the limitation statement in 15 seconds. Skip the second scenario and export. Use only if the portal's verified video limit requires it.

## Review checklist

- [ ] If portal video rules exist, comply with exact duration, host, visibility, and format requirements.
- [ ] Badge and narration both identify the initial scenario as precomputed.
- [ ] Side A and Side B clicks visibly highlight their respective source text.
- [ ] HIPAA claim is described as absent from the supplied sample, not absent from the real world.
- [ ] Quote checks are described as corpus text matching, not factual validation.
- [ ] No API key, private information, or unrelated browser content appears.
- [ ] Do not claim OCR, web search, elimination of hallucinations, perfect accuracy, or guaranteed outcomes.
- [ ] If recorded, review the full file and confirm audio, text legibility, and public judge access before submitting the link.
