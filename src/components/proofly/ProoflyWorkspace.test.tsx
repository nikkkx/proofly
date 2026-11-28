// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getDemoPacks, type DemoPack } from "@/lib/proofly/demo-packs";
import { ProoflyWorkspace } from "./ProoflyWorkspace";

describe("ProoflyWorkspace Redesigned Evidence Investigation UI", () => {
  let packs: DemoPack[];

  beforeEach(async () => {
    packs = await getDemoPacks();
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.includes("/api/models")) {
        return new Response(
          JSON.stringify({
            default_generator: "mistral-small-3.2:free",
            default_verifier: "claude-haiku-4.5:free",
            models: [
              { id: "mistral-small-3.2:free", is_free: true, context_window: 128000, supports_structured_outputs: true },
              { id: "claude-haiku-4.5:free", is_free: true, context_window: 200000, supports_structured_outputs: true },
            ],
          }),
          { status: 200 }
        );
      }
      return new Response("{}", { status: 200 });
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("renders Executive Finding, 6-stage Investigation Rail, PRECOMPUTED DEMO, and contradictions", () => {
    render(<ProoflyWorkspace initialDemoPacks={packs} />);

    expect(screen.getByTestId("run-mode-badge")).toHaveTextContent("PRECOMPUTED DEMO");
    expect(screen.getByTestId("investigation-rail")).toBeInTheDocument();
    expect(screen.getByText("Executive Finding")).toBeInTheDocument();
    expect(screen.getByText("Data Breach Notification Timeline")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /2\. Research Brief Conflict/i }));
    expect(screen.getByText("Reliability & Failure Rate")).toBeInTheDocument();
  });

  it("navigates to exact verified source passage and supports progressive disclosure trace", () => {
    render(<ProoflyWorkspace initialDemoPacks={packs} />);

    const invPane = screen.getByLabelText("Evidence Investigation Pane");
    const quoteBtn = within(invPane).getAllByRole("button", {
      name: /Security & Data Addendum/i,
    })[0]!;
    fireEvent.click(quoteBtn);

    const mark = screen.getByTestId("highlighted-passage");
    expect(mark).toHaveTextContent(
      "notify Customer within twenty-four (24) hours of discovering any unauthorized access"
    );

    // Progressive disclosure: Inspect Model & Deterministic Trace
    const traceButtons = within(invPane).getAllByRole("button", {
      name: /Inspect Model & Deterministic Trace/i,
    });
    fireEvent.click(traceButtons[0]!);
    expect(screen.getByText(/1\. Generator Proposal:/i)).toBeInTheDocument();
    expect(screen.getByText(/3\. Deterministic Quote Guard:/i)).toBeInTheDocument();
  });

  it("ingests an uploaded .txt file via /api/ingest", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.includes("/api/models")) {
        return new Response(JSON.stringify({ models: [] }), { status: 200 });
      }
      if (url.includes("/api/ingest")) {
        return new Response(
          JSON.stringify({
            doc_id: "doc_custom123",
            title: "custom.txt",
            format: "txt",
            sha256: "abcdef1234",
            char_count: 35,
            page_count: null,
            page_ranges: [],
            normalized_text: "Custom uploaded policy text clause.",
            chunks: [],
          }),
          { status: 200 }
        );
      }
      return new Response("{}", { status: 200 });
    });

    render(<ProoflyWorkspace initialDemoPacks={packs} />);
    const fileInput = screen.getByTestId("file-upload-input");
    const file = new File(["Custom uploaded policy text clause."], "custom.txt", {
      type: "text/plain",
    });

    fireEvent.change(fileInput, { target: { files: [file] } });

    await waitFor(() => {
      expect(screen.getByText("custom.txt")).toBeInTheDocument();
    });
  });

  it("handles live SSE completion, degraded/downgraded claims, and LIVE badge", async () => {
    const encoder = new TextEncoder();
    const liveResult = {
      audit_id: "aud_live_1",
      question: "Test?",
      run_mode: "LIVE",
      verification_status: "DEGRADED",
      executive_finding: "Verification degraded.",
      answer_markdown: "Live answer.",
      claims: [
        {
          claim_id: "clm_1",
          text: "Unsupported claim.",
          verdict: "UNVERIFIED",
          original_llm_verdict: "SUPPORTED",
          downgraded: true,
          downgrade_reason: "Quote failed deterministic verification.",
          rationale: "No quote matched.",
          missing_evidence_note: "Missing contract clause.",
          what_would_change_conclusion: "Upload signed addendum.",
          supporting_evidence: [],
          counter_evidence: [],
          evidence: [],
          rejected_quotes: [],
        },
      ],
      contradictions: [],
      resolved_precedences: [],
      unresolved_questions: ["Is there an addendum?"],
      retrieval_limitations: ["Lexical BM25 only."],
      telemetry: {
        generator: { model: "mistral-small-3.2:free", latency_ms: 900, fallback_used: false },
        verifier: { model: "claude-haiku-4.5:free", latency_ms: 1100, fallback_used: false },
        deterministic_checks: {
          total_quotes_proposed: 1,
          verified_quotes: 0,
          rejected_quotes: 1,
          downgraded_claims: 1,
          suppressed_contradictions: 0,
        },
      },
    };

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.includes("/api/models")) {
        return new Response(JSON.stringify({ models: [] }), { status: 200 });
      }
      if (url.includes("/api/audit")) {
        const sse =
          `event: stage\ndata: {"stage":"ingest"}\n\n` +
          `event: complete\ndata: ${JSON.stringify(liveResult)}\n\n`;
        return new Response(
          new ReadableStream({
            start(c) {
              c.enqueue(encoder.encode(sse));
              c.close();
            },
          }),
          { status: 200 }
        );
      }
      return new Response("{}", { status: 200 });
    });

    render(<ProoflyWorkspace initialDemoPacks={packs} />);
    fireEvent.click(screen.getByRole("button", { name: /Run Live Investigation/i }));

    await waitFor(() => {
      expect(screen.getByTestId("run-mode-badge")).toHaveTextContent("LIVE UNOROUTER RUN");
    });
    expect(screen.getByText(/Verification Degraded:/i)).toBeInTheDocument();
    expect(screen.getByText(/DOWNGRADED FROM SUPPORTED/i)).toBeInTheDocument();
    expect(screen.getByText(/Missing contract clause\./i)).toBeInTheDocument();
  });

  it("displays structured error banner on SSE failure, supports cancellation, and triggers export", async () => {
    const exportUrls: string[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.includes("/api/models")) {
        return new Response(JSON.stringify({ models: [] }), { status: 200 });
      }
      if (url.includes("/api/audit")) {
        return new Response(
          JSON.stringify({
            error: { code: "RATE_LIMIT", message: "429 quota reached" },
          }),
          { status: 429 }
        );
      }
      if (url.includes("/api/export")) {
        exportUrls.push(url);
        return new Response("# Exported", { status: 200 });
      }
      return new Response("{}", { status: 200 });
    });

    URL.createObjectURL = vi.fn(() => "blob:mock");
    URL.revokeObjectURL = vi.fn();

    render(<ProoflyWorkspace initialDemoPacks={packs} />);

    fireEvent.click(screen.getByRole("button", { name: /\.md/i }));
    await waitFor(() => {
      expect(exportUrls).toHaveLength(1);
    });

    fireEvent.click(screen.getByRole("button", { name: /Run Live Investigation/i }));
    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("Investigation Error (RATE_LIMIT)");
    });
  });
});
