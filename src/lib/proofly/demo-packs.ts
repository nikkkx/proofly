import { ingestDocument } from "./ingest.ts";
import {
  applyDeterministicClaimGuardrail,
  validateCandidateQuote,
} from "./quote-validator.ts";
import type {
  AuditResult,
  CandidateQuote,
  ClaimVerdict,
  RejectedQuote,
  SourceDocument,
  ValidatedEvidence,
  VerifiedClaim,
  VerifiedContradiction,
} from "./types.ts";

export interface DemoPack {
  id: string;
  title: string;
  subtitle: string;
  why_it_matters: string;
  question: string;
  sources: SourceDocument[];
  precomputed_snapshot: AuditResult & {
    snapshot_label: "PRECOMPUTED DEMO";
    is_precomputed_demo: true;
  };
}

interface SnapshotDraft {
  audit_id: string;
  question: string;
  executive_finding: string;
  answer_markdown: string;
  claims: Array<{
    claim_text: string;
    verdict: ClaimVerdict;
    rationale: string;
    stage1_proposal: string;
    stage2_challenge: string;
    missing_evidence_note: string | null;
    what_would_change_conclusion: string | null;
    supporting_quotes: CandidateQuote[];
    counter_quotes: CandidateQuote[];
  }>;
  contradictions: Array<{
    topic: string;
    side_a: CandidateQuote & { summary: string };
    side_b: CandidateQuote & { summary: string };
    explanation: string;
  }>;
  unresolved_questions: string[];
}

function buildValidatedSnapshot(
  sources: SourceDocument[],
  draft: SnapshotDraft
): DemoPack["precomputed_snapshot"] {
  const docsById = new Map(sources.map((s) => [s.doc_id, s]));
  let totalQuotes = 0;
  let verifiedQuotes = 0;
  let rejectedQuotes = 0;
  let downgradedClaims = 0;

  const claims: VerifiedClaim[] = draft.claims.map((c, idx) => {
    const supporting: ValidatedEvidence[] = [];
    const counter: ValidatedEvidence[] = [];
    const rejected: RejectedQuote[] = [];

    for (const cq of c.supporting_quotes) {
      totalQuotes++;
      const res = validateCandidateQuote(cq, docsById);
      if (res.ok) {
        verifiedQuotes++;
        supporting.push(res.evidence);
      } else {
        rejectedQuotes++;
        rejected.push(res.rejected);
        throw new Error(
          `Demo snapshot "${draft.audit_id}" has invalid supporting quote "${cq.quote_text}" (${res.rejected.reason})`
        );
      }
    }

    for (const cq of c.counter_quotes) {
      totalQuotes++;
      const res = validateCandidateQuote(cq, docsById);
      if (res.ok) {
        verifiedQuotes++;
        counter.push(res.evidence);
      } else {
        rejectedQuotes++;
        rejected.push(res.rejected);
        throw new Error(
          `Demo snapshot "${draft.audit_id}" has invalid counter quote "${cq.quote_text}" (${res.rejected.reason})`
        );
      }
    }

    const combined = [...supporting, ...counter];
    const guardrail = applyDeterministicClaimGuardrail({
      llmVerdict: c.verdict,
      validatedEvidence: combined,
      rejectedQuotes: rejected,
    });
    if (guardrail.downgraded) downgradedClaims++;

    return {
      claim_id: `clm_${idx + 1}`,
      text: c.claim_text,
      verdict: guardrail.finalVerdict,
      original_llm_verdict: c.verdict,
      downgraded: guardrail.downgraded,
      downgrade_reason: guardrail.downgradeReason,
      rationale: c.rationale,
      missing_evidence_note: c.missing_evidence_note,
      what_would_change_conclusion: c.what_would_change_conclusion,
      supporting_evidence: supporting,
      counter_evidence: counter,
      evidence: combined,
      rejected_quotes: rejected,
      model_contributions: {
        stage1_proposal: c.stage1_proposal,
        stage2_challenge: c.stage2_challenge,
        deterministic_status:
          combined.length > 0
            ? `Verified ${combined.length} verbatim passage(s) with exact character offsets.`
            : "No supporting passages in corpus; UNVERIFIED status enforced.",
      },
    };
  });

  const contradictions: VerifiedContradiction[] = draft.contradictions.map((con, idx) => {
    totalQuotes += 2;
    const resA = validateCandidateQuote(con.side_a, docsById);
    const resB = validateCandidateQuote(con.side_b, docsById);
    if (!resA.ok || !resB.ok) {
      throw new Error(
        `Demo snapshot "${draft.audit_id}" has invalid contradiction quote on "${con.topic}"`
      );
    }
    verifiedQuotes += 2;

    return {
      contradiction_id: `con_${idx + 1}`,
      topic: con.topic,
      side_a: {
        doc_id: resA.evidence.doc_id,
        doc_title: resA.evidence.doc_title,
        quote_text: resA.evidence.quote_text,
        start_char: resA.evidence.start_char,
        end_char: resA.evidence.end_char,
        page_number: resA.evidence.page_number,
        summary: con.side_a.summary,
      },
      side_b: {
        doc_id: resB.evidence.doc_id,
        doc_title: resB.evidence.doc_title,
        quote_text: resB.evidence.quote_text,
        start_char: resB.evidence.start_char,
        end_char: resB.evidence.end_char,
        page_number: resB.evidence.page_number,
        summary: con.side_b.summary,
      },
      explanation: con.explanation,
    };
  });

  return {
    audit_id: draft.audit_id,
    question: draft.question,
    run_mode: "SNAPSHOT",
    snapshot_label: "PRECOMPUTED DEMO",
    is_precomputed_demo: true,
    verification_status: "COMPLETE",
    executive_finding: draft.executive_finding,
    answer_markdown: draft.answer_markdown,
    claims,
    contradictions,
    resolved_precedences: [],
    unresolved_questions: draft.unresolved_questions,
    retrieval_limitations: [
      "PRECOMPUTED DEMO: Quotations are deterministically validated against the demo corpus. Click 'Run Live Investigation' with an UnoRouter key for fresh live inference.",
    ],
    telemetry: {
      generator: { model: "precomputed-demo", latency_ms: 0, fallback_used: false },
      verifier: { model: "deterministic-snapshot", latency_ms: 0, fallback_used: false },
      deterministic_checks: {
        total_quotes_proposed: totalQuotes,
        verified_quotes: verifiedQuotes,
        rejected_quotes: rejectedQuotes,
        downgraded_claims: downgradedClaims,
        suppressed_contradictions: 0,
      },
    },
  };
}

let cachedDemoPacks: DemoPack[] | null = null;

export async function getDemoPacks(): Promise<DemoPack[]> {
  if (cachedDemoPacks) return cachedDemoPacks;

  // Pack 1: SaaS Contract vs SLA & Security Addendum
  const p1Doc1 = await ingestDocument({
    title: "Master Services Agreement (MSA)",
    format: "md",
    rawText: `# Master Services Agreement
Section 8.2 (Data Incidents): In the event of a confirmed security breach affecting Customer Data, Vendor shall notify Customer in writing within seventy-two (72) hours of confirmation.
Section 11.1 (Termination): Either party may terminate for material breach upon thirty (30) days prior written notice if the breach remains uncured.`,
  });
  const p1Doc2 = await ingestDocument({
    title: "Service Level Agreement (SLA)",
    format: "md",
    rawText: `# Service Level Agreement
Section 2.1 (Availability): Vendor guarantees 99.9% monthly uptime for the Production API, excluding scheduled maintenance windows announced 48 hours in advance.
Section 2.3 (Credits): Service credits are Customer's sole and exclusive remedy for SLA shortfalls.`,
  });
  const p1Doc3 = await ingestDocument({
    title: "Security & Data Addendum",
    format: "md",
    rawText: `# Security & Data Processing Addendum
Section 4.1 (Breach Notice): Notwithstanding any longer window in the MSA, Vendor must notify Customer within twenty-four (24) hours of discovering any unauthorized access to Customer Data.
Section 5.2 (Encryption): All Customer Data at rest is encrypted using AES-256.`,
  });

  const pack1: DemoPack = {
    id: "saas-contract-sla",
    title: "SaaS Contract vs. SLA",
    subtitle: "72h vs 24h breach notice conflict + partial uptime + unverified HIPAA",
    why_it_matters:
      "Pre-signature vendor audit across 3 legal documents where conflicting breach-notice windows and missing compliance terms create hidden liability.",
    question:
      "What are our data breach notification timelines, uptime guarantees, and HIPAA BAA coverage?",
    sources: [p1Doc1, p1Doc2, p1Doc3],
    precomputed_snapshot: buildValidatedSnapshot([p1Doc1, p1Doc2, p1Doc3], {
      audit_id: "demo_saas_contract_sla",
      question:
        "What are our data breach notification timelines, uptime guarantees, and HIPAA BAA coverage?",
      executive_finding:
        "Do not sign without clarification: 1 critical breach-notice conflict (72h after confirmation vs. 24h upon discovery), 1 conditional uptime guarantee, and 1 unverified HIPAA BAA compliance gap.",
      answer_markdown:
        "The **Master Services Agreement** specifies a 72-hour breach notification window, which conflicts with the **Security & Data Addendum** requiring 24-hour notification. Uptime is guaranteed at 99.9% monthly excluding scheduled maintenance. None of the supplied documents mention HIPAA BAA coverage.",
      claims: [
        {
          claim_text:
            "Breach notification timelines conflict between the MSA (72 hours) and Security Addendum (24 hours).",
          verdict: "CONTRADICTED",
          rationale:
            "MSA Section 8.2 states 72 hours after confirmation, whereas Security Addendum Section 4.1 mandates 24 hours upon discovery.",
          stage1_proposal: "Identified two different breach-notice windows across MSA and Addendum.",
          stage2_challenge: "Confirmed both clauses target the same incident-notification obligation with incompatible triggers and timelines.",
          missing_evidence_note: null,
          what_would_change_conclusion:
            "An explicit Order of Precedence clause specifying which document supersedes in the event of conflict.",
          supporting_quotes: [
            {
              doc_id: p1Doc1.doc_id,
              quote_text: "notify Customer in writing within seventy-two (72) hours of confirmation.",
            },
          ],
          counter_quotes: [
            {
              doc_id: p1Doc3.doc_id,
              quote_text: "notify Customer within twenty-four (24) hours of discovering any unauthorized access",
            },
          ],
        },
        {
          claim_text: "Vendor guarantees 99.9% unconditional uptime.",
          verdict: "PARTIALLY_SUPPORTED",
          rationale:
            "SLA Section 2.1 guarantees 99.9% monthly uptime, but explicitly excludes announced scheduled maintenance windows.",
          stage1_proposal: "Extracted 99.9% monthly uptime commitment from SLA.",
          stage2_challenge: "Challenged 'unconditional' framing: found scheduled maintenance carve-out in the same clause.",
          missing_evidence_note: "Maximum duration/frequency of scheduled maintenance is not specified.",
          what_would_change_conclusion:
            "An SLA amendment capping scheduled maintenance hours or removing the exclusion.",
          supporting_quotes: [
            {
              doc_id: p1Doc2.doc_id,
              quote_text:
                "Vendor guarantees 99.9% monthly uptime for the Production API, excluding scheduled maintenance windows announced 48 hours in advance.",
            },
          ],
          counter_quotes: [],
        },
        {
          claim_text: "Vendor provides a signed HIPAA Business Associate Agreement (BAA).",
          verdict: "UNVERIFIED",
          rationale: "No supplied document mentions HIPAA or a Business Associate Agreement.",
          stage1_proposal: "Flagged HIPAA BAA as absent from retrieved passages.",
          stage2_challenge: "Searched all 3 documents; confirmed zero mentions of HIPAA or BAA.",
          missing_evidence_note: "No HIPAA or BAA clause found in MSA, SLA, or Security Addendum.",
          what_would_change_conclusion:
            "Upload an executed HIPAA Business Associate Agreement or healthcare compliance schedule.",
          supporting_quotes: [],
          counter_quotes: [],
        },
      ],
      contradictions: [
        {
          topic: "Data Breach Notification Timeline",
          side_a: {
            doc_id: p1Doc1.doc_id,
            quote_text: "notify Customer in writing within seventy-two (72) hours of confirmation.",
            summary: "72 hours after confirmation (MSA)",
          },
          side_b: {
            doc_id: p1Doc3.doc_id,
            quote_text: "notify Customer within twenty-four (24) hours of discovering any unauthorized access",
            summary: "24 hours upon discovery (Security Addendum)",
          },
          explanation:
            "MSA allows 72 hours post-confirmation while the Security Addendum mandates 24 hours from discovery.",
        },
      ],
      unresolved_questions: [
        "Does Vendor provide a signed HIPAA Business Associate Agreement (BAA)?",
        "Which document governs if MSA Section 8.2 and Security Addendum Section 4.1 conflict?",
      ],
    }),
  };

  // Pack 2: Research Brief Conflict
  const p2Doc1 = await ingestDocument({
    title: "Press Release Summary",
    format: "md",
    rawText: `# Press Release: Model v4 Launch
Our new Model v4 achieves 100% reliability across all enterprise benchmarks with zero reported failure modes in production trials.`,
  });
  const p2Doc2 = await ingestDocument({
    title: "External Peer Review Notes",
    format: "md",
    rawText: `# External Peer Review
Finding 3: While Cohort A performed well, Cohort B exhibited a 12% failure rate under adversarial multi-turn prompts. The authors did not disclose the total sample size for Cohort C.`,
  });

  const pack2: DemoPack = {
    id: "research-brief-conflict",
    title: "Research Brief Conflict",
    subtitle: "Press release 'zero failures' vs Peer Review '12% failure rate'",
    why_it_matters:
      "Comparing marketing launch claims against independent peer-review findings to catch cherry-picked reliability metrics.",
    question:
      "Does Model v4 achieve 100% reliability across all cohorts, and what is Cohort C's sample size?",
    sources: [p2Doc1, p2Doc2],
    precomputed_snapshot: buildValidatedSnapshot([p2Doc1, p2Doc2], {
      audit_id: "demo_research_conflict",
      question:
        "Does Model v4 achieve 100% reliability across all cohorts, and what is Cohort C's sample size?",
      executive_finding:
        "Headline claim refuted: Press Release asserts 100% reliability with zero failures, directly contradicted by Peer Review Cohort B (12% failure rate). Cohort C sample size remains undisclosed.",
      answer_markdown:
        "The Press Release claims 100% reliability with zero failure modes, directly contradicting External Peer Review Notes showing a 12% failure rate in Cohort B. Cohort C's sample size is undisclosed.",
      claims: [
        {
          claim_text: "Model v4 has zero failure modes across all cohorts.",
          verdict: "CONTRADICTED",
          rationale:
            "Press Release claims zero reported failure modes, but Peer Review Finding 3 documents a 12% failure rate in Cohort B.",
          stage1_proposal: "Noted 100% reliability claim in Press Release.",
          stage2_challenge: "Found direct counter-evidence in Peer Review Finding 3 (12% failure rate in Cohort B).",
          missing_evidence_note: null,
          what_would_change_conclusion:
            "Reconciled raw evaluation logs explaining whether Cohort B was excluded from the production trial.",
          supporting_quotes: [
            {
              doc_id: p2Doc1.doc_id,
              quote_text:
                "achieves 100% reliability across all enterprise benchmarks with zero reported failure modes",
            },
          ],
          counter_quotes: [
            {
              doc_id: p2Doc2.doc_id,
              quote_text: "Cohort B exhibited a 12% failure rate under adversarial multi-turn prompts.",
            },
          ],
        },
        {
          claim_text: "Cohort C included at least 500 evaluation samples.",
          verdict: "UNVERIFIED",
          rationale: "Peer Review explicitly notes Cohort C's sample size was not disclosed.",
          stage1_proposal: "Checked for Cohort C sample count.",
          stage2_challenge: "Confirmed sample size is explicitly missing per Peer Review notes.",
          missing_evidence_note: "Total sample size for Cohort C is missing from all sources.",
          what_would_change_conclusion:
            "An appendix or dataset card reporting exact Cohort C sample counts.",
          supporting_quotes: [],
          counter_quotes: [
            {
              doc_id: p2Doc2.doc_id,
              quote_text: "The authors did not disclose the total sample size for Cohort C.",
            },
          ],
        },
      ],
      contradictions: [
        {
          topic: "Reliability & Failure Rate",
          side_a: {
            doc_id: p2Doc1.doc_id,
            quote_text:
              "achieves 100% reliability across all enterprise benchmarks with zero reported failure modes",
            summary: "Claims 100% reliability / zero failures",
          },
          side_b: {
            doc_id: p2Doc2.doc_id,
            quote_text: "Cohort B exhibited a 12% failure rate under adversarial multi-turn prompts.",
            summary: "Documents 12% failure rate in Cohort B",
          },
          explanation:
            "Marketing press release claims zero failures while peer review records a 12% failure rate in Cohort B.",
        },
      ],
      unresolved_questions: [
        "What was the total evaluation sample size for Cohort C?",
      ],
    }),
  };

  // Pack 3: Engineering RFC vs Production Runbook
  const p3Doc1 = await ingestDocument({
    title: "Auth Migration RFC-019",
    format: "md",
    rawText: `# RFC-019: Short-Lived Session Tokens
Decision: Access token TTL is reduced to 15 minutes globally. Legacy 24-hour tokens will be rejected starting v2.4. Rollback requires running \`auth-ctl revert --mode=strict\`.`,
  });
  const p3Doc2 = await ingestDocument({
    title: "Production Deployment Runbook",
    format: "md",
    rawText: `# Production Runbook (Auth Service)
Token Policy: Access tokens remain valid for 24 hours after issuance.
Rollback Procedure: In case of error spikes, execute \`auth-ctl rollback --force\`.`,
  });

  const pack3: DemoPack = {
    id: "rfc-vs-runbook",
    title: "Engineering RFC vs. Runbook",
    subtitle: "15-min token TTL vs stale 24-hour runbook & conflicting rollback command",
    why_it_matters:
      "Auditing an approved architecture RFC against the on-call production runbook to catch dangerous operational drift before deployment.",
    question:
      "What is the access token TTL and the approved rollback command?",
    sources: [p3Doc1, p3Doc2],
    precomputed_snapshot: buildValidatedSnapshot([p3Doc1, p3Doc2], {
      audit_id: "demo_rfc_runbook",
      question: "What is the access token TTL and the approved rollback command?",
      executive_finding:
        "Operational drift detected: Production Runbook contradicts RFC-019 on both access token TTL (24h vs. 15m) and the emergency rollback command.",
      answer_markdown:
        "RFC-019 and the Production Runbook contradict each other on both access token TTL (15 minutes vs 24 hours) and the rollback command (`auth-ctl revert --mode=strict` vs `auth-ctl rollback --force`).",
      claims: [
        {
          claim_text: "Access token TTL is 15 minutes.",
          verdict: "CONTRADICTED",
          rationale:
            "RFC-019 sets TTL to 15 minutes, while the Production Runbook still specifies 24 hours.",
          stage1_proposal: "Extracted 15-minute TTL decision from RFC-019.",
          stage2_challenge: "Found stale 24-hour TTL policy in Production Runbook.",
          missing_evidence_note: null,
          what_would_change_conclusion:
            "An updated Production Runbook or deployment changelog confirming v2.4 rollout.",
          supporting_quotes: [
            {
              doc_id: p3Doc1.doc_id,
              quote_text: "Access token TTL is reduced to 15 minutes globally.",
            },
          ],
          counter_quotes: [
            {
              doc_id: p3Doc2.doc_id,
              quote_text: "Access tokens remain valid for 24 hours after issuance.",
            },
          ],
        },
        {
          claim_text: "The rollback command is consistent across documentation.",
          verdict: "CONTRADICTED",
          rationale:
            "RFC-019 specifies `auth-ctl revert --mode=strict`, whereas the Runbook specifies `auth-ctl rollback --force`.",
          stage1_proposal: "Compared rollback instructions across RFC and Runbook.",
          stage2_challenge: "Confirmed two incompatible CLI commands exist across the two documents.",
          missing_evidence_note: null,
          what_would_change_conclusion:
            "Confirmation from the Auth Service CLI reference on which rollback flag is active.",
          supporting_quotes: [
            {
              doc_id: p3Doc1.doc_id,
              quote_text: "Rollback requires running `auth-ctl revert --mode=strict`.",
            },
          ],
          counter_quotes: [
            {
              doc_id: p3Doc2.doc_id,
              quote_text: "In case of error spikes, execute `auth-ctl rollback --force`.",
            },
          ],
        },
      ],
      contradictions: [
        {
          topic: "Access Token TTL",
          side_a: {
            doc_id: p3Doc1.doc_id,
            quote_text: "Access token TTL is reduced to 15 minutes globally.",
            summary: "15 minutes (RFC-019)",
          },
          side_b: {
            doc_id: p3Doc2.doc_id,
            quote_text: "Access tokens remain valid for 24 hours after issuance.",
            summary: "24 hours (Stale Runbook)",
          },
          explanation: "Production Runbook has not been updated to match RFC-019's 15-minute TTL.",
        },
        {
          topic: "Rollback CLI Command",
          side_a: {
            doc_id: p3Doc1.doc_id,
            quote_text: "Rollback requires running `auth-ctl revert --mode=strict`.",
            summary: "auth-ctl revert --mode=strict (RFC-019)",
          },
          side_b: {
            doc_id: p3Doc2.doc_id,
            quote_text: "In case of error spikes, execute `auth-ctl rollback --force`.",
            summary: "auth-ctl rollback --force (Runbook)",
          },
          explanation: "RFC and Runbook specify different rollback CLI commands.",
        },
      ],
      unresolved_questions: [
        "Has v2.4 already deployed to production, making the 24-hour Runbook unsafe for on-call?",
      ],
    }),
  };

  cachedDemoPacks = [pack1, pack2, pack3];
  return cachedDemoPacks;
}
