# PROOFLY — Phase 6A Submission Preparation Report

**Reviewed:** 2026-11-28
**Project:** `/home/nikk/.gemini/antigravity/scratch/proofly`
**Status:** Submission materials prepared; portal, recording, eligibility confirmation, and final submission remain user-only.

## 1. Work completed in this pass

- Re-read the existing demo plan, judge pitch, submission checklist, Phase 6A report, README, architecture notes, production QA report, relevant pipeline/quote-validation code, and repository status.
- Independently inspected the public CircuitFeed event page, its rendered metadata, the CircuitFeed-authored DEV announcement, public GitHub repo, live Vercel homepage and APIs, and current demo UI in the user's browser.
- Rewrote `docs/HACKATHON_SUBMISSION_CHECKLIST.md` with copy-ready title, short and long descriptions, problem/solution, innovation, UnoRouter use, architecture, limitations, verified project status, portal-only unknowns, and remaining actions.
- Rewrote `docs/JUDGE_PITCH.md` with 30-second and 60-second pitches, judge FAQ, architecture, UnoRouter explanation, limitations, and accurate demo cues.
- Rewrote `docs/FINAL_DEMO_RECORDING_PLAN.md` with a timed walkthrough, narration, portal-dependent video guidance, shorter option, and truthfulness checklist.
- Updated this report to distinguish current direct observations from previous QA report assertions.
- No production source code, production deployment, portal submission, video file, account data, API key, or API quota was changed or used.

## 2. Independently verified public event facts

The official event page at https://www.circuitfeed.tech/hackathon/build-with-unorouter returned HTTP 200. Its title/description identify the Build Anything Hackathon, CircuitFeed, UnoRouter, Swiftalk, and ages 18+. Its JSON-LD event metadata gives `endDate: 2026-12-12T23:59:00+05:30`, which is **December 12, 2026, 11:59 PM IST**. This resolves the earlier report's confusing `00:00 UTC / 05:30 IST` interpretation; that conversion was not the same instant as the official metadata and should not be repeated.

The public description says to build an app, agent, or tool using the UnoRouter API. It lists UnoRouter credit prizes, with first/second/third place available for 20+ valid submissions, and only first place for 5–19 valid submissions. It also states ages 18+. The CircuitFeed-authored DEV announcement corroborates the original-project requirement and December 12 date, but not the closing time.

The public event page did **not** expose exact submission fields or character limits, a video requirement or video hosting/access/duration rules, judging weights, team/originality declarations, or required legal/AI/tool disclosures. No video or submission portal workflow should be presumed. The user's stated boundary excludes final submission authorization; user logs in and reviews/answers any portal-only items.

## 3. Project facts checked against current surfaces

- Public repo `https://github.com/nikkkx/proofly` is marked Public. `git ls-remote origin HEAD refs/heads/main` returned `4bbfab035efab6e07e9f137872762faf5f47e195` for both `HEAD` and `main`.
- Live app `https://proofly-ivory.vercel.app/` returned HTTP 200. The current UI showed the precomputed demo label and explanation, three source documents, three claim verdicts (including `UNVERIFIED`), a 72-hour vs. 24-hour contradiction, and a `5 / 5` quote check statistic.
- Clicking source navigation was not needed to validate presence of the UI controls this pass; prior Phase 5B.4 report describes direct click-to-highlight QA. Current UI exposes Side A and Side B buttons and the source text.
- `/api/health` returned HTTP 200 with `demo_key_configured: false` and base URL `https://api.unorouter.com/v1`.
- `/api/demos` returned HTTP 200 with three demo packs.
- Existing source `src/lib/proofly/pipeline.ts` implements separate generator and verifier stages, then deterministic quote checks; `src/lib/proofly/quote-validator.ts` verifies matches against supplied document text and computes offsets.
- The visible precomputed demo telemetry uses `precomputed-demo` and `deterministic-snapshot`. The UI calls the section “UnoRouter Model Provenance,” but this specific snapshot does not represent actual live UnoRouter calls. The revised copy calls this out explicitly.

## 4. Prior QA assertions kept separate

`docs/PHASE_5B_4_PRODUCTION_QA_REPORT.md` contains earlier browser-agent QA claims about all three demos, click-to-highlight behavior, exports, responsive widths, secret scanning, and API routes. Those detailed checks were **not all repeated** in this submission-preparation pass. The prior report itself marks production live BYO-key audit and production PDF ingest as NOT TESTED. This report does not upgrade those to verified.

## 5. Changed files

- `docs/FINAL_DEMO_RECORDING_PLAN.md`
- `docs/JUDGE_PITCH.md`
- `docs/HACKATHON_SUBMISSION_CHECKLIST.md`
- `docs/PHASE_6A_SUBMISSION_PREPARATION_REPORT.md`

Other untracked/modified report files existed before this pass and were left untouched.

## 6. Remaining user-only actions / blockers

1. Participant checks the public 18+ eligibility condition and any portal terms personally. Do not submit or attest to eligibility if it is not met.
2. Participant signs in to CircuitFeed and records the actual fields/limits, judging rubric, video requirements, originality/team requirements, and disclosures shown there. Unknown items are clearly pending in the checklist.
3. If a video is required or desired, participant records and hosts it under the actual portal rules. No video was recorded here.
4. Participant reviews any final attestations and authorizes/submits the entry. No portal form was submitted.

## 7. Validation status

Read-only external checks completed: official page HTTP 200 and metadata, public repo visibility/head, deployment homepage HTTP 200, production health and demos endpoints HTTP 200, and current browser UI state. Documentation diff and repository checks are pending completion after this edit. No live inference was run, no secret was accessed or printed, and no production change was made.
