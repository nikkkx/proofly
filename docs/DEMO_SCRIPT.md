# PROOFLY — Judge-Facing Demo Script (2–3 Minutes)

**Target Audience:** Hackathon judges & non-technical or technical evaluators  
**Goal:** Show PROOFLY's value in the first 30 seconds without jargon or inflated claims.

---

## 0:00 – 0:25 | Opening Hook & Problem Statement
- **Screen:** PROOFLY 3-Pane Audit Workspace open on Scenario #1 (`SaaS Contract vs. SLA`).
- **Narration:**
  > "When you ask a normal AI assistant to summarize three legal contracts or technical reports, it gives you a smooth, confident paragraph. But when two documents disagree—or when the AI guesses—it hides the conflict and asks you to trust it blindly.
  > **PROOFLY** flips that: *Don't just trust AI. See why it deserves your trust.*"

## 0:25 – 0:55 | One-Click Demo & 3-Pane Overview
- **Action:** Point to the top bar (`PRECOMPUTED DEMO` badge) and the 3 panes:
  - **Left:** Source documents (`Master Services Agreement`, `SLA`, `Security & Data Addendum`).
  - **Center:** Synthesized Answer + **Claims Ledger** with color-coded verdicts (`CONTRADICTED`, `PARTIALLY SUPPORTED`, `UNVERIFIED`).
  - **Right:** **Contradiction Detector**, **UnoRouter Model Provenance**, and **Deterministic Quote Guardrail**.
- **Narration:**
  > "For instant evaluation, PROOFLY loads pre-validated demo scenarios in under a second—clearly labeled `PRECOMPUTED DEMO`—while `Run Live Audit` runs real-time cross-model verification through UnoRouter."

## 0:55 – 1:35 | Claim-to-Source Navigation & Contradiction Explanation
- **Action:**
  1. Click **Side A** (`Master Services Agreement`) in the Right Pane's Contradiction Card -> Left Pane jumps and highlights `"notify Customer in writing within seventy-two (72) hours of confirmation."`
  2. Click **Side B** (`Security & Data Addendum`) -> Left Pane switches tab and highlights `"notify Customer within twenty-four (24) hours of discovering any unauthorized access"`.
- **Narration:**
  > "Notice what happened here: the MSA says 72 hours, while the Security Addendum says 24 hours. Instead of blending them into a vague answer, PROOFLY puts both exact quotes side-by-side. Clicking either side takes you straight to the exact highlighted passage in the original document."

## 1:35 – 2:05 | Unverified Claims & Honest AI
- **Action:** Scroll Center Pane to the `UNVERIFIED` claim (`"Vendor provides a signed HIPAA Business Associate Agreement (BAA)."`), and point to the `Deterministic Quote Guardrail` card in the Right Pane.
- **Narration:**
  > "Even more important: we asked about HIPAA BAA coverage, which isn't in any of the three documents. PROOFLY marks it `UNVERIFIED` and explains what is missing.
  > Under the hood, UnoRouter orchestrates two *different* model families—one generates claims, an independent model audits them—and then our non-LLM deterministic code checks every quote character-by-character. If a model invents a quote, our code rejects it and downgrades the claim."

## 2:05 – 2:30 | Quick Switch + Export + Closing Differentiator
- **Action:** Click `3. Engineering RFC vs. Runbook` (showing 2 contradictions caught: `15 min` vs `24h` TTL and conflicting rollback CLI commands) and click `.md` Export.
- **Narration:**
  > "Whether you're auditing contracts, research briefs, or stale engineering runbooks, you can export the full evidence-linked report in Markdown or JSON. PROOFLY doesn't ask you to trust AI—it gives you the exact evidence to verify it yourself."
