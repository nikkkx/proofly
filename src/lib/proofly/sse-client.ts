import type { AuditResult, SourceDocument } from "./types.ts";

export type AuditSseCallbacks = {
  onStage?: (data: { stage: string; message?: string; model?: string }) => void;
  onAnswer?: (data: {
    answer_markdown: string;
    generator_model: string;
    latency_ms: number;
  }) => void;
  onComplete?: (result: AuditResult) => void;
  onError?: (err: { code: string; message: string }) => void;
};

export async function streamAuditSse(params: {
  question: string;
  sources: SourceDocument[];
  generatorModel?: string;
  verifierModel?: string;
  byoApiKey?: string;
  signal?: AbortSignal;
  callbacks: AuditSseCallbacks;
  fetchImpl?: typeof fetch;
}): Promise<void> {
  const fetchFn = params.fetchImpl ?? fetch;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (params.byoApiKey?.trim()) {
    headers["X-UnoRouter-Key"] = params.byoApiKey.trim();
  }

  const res = await fetchFn("/api/audit", {
    method: "POST",
    headers,
    signal: params.signal,
    body: JSON.stringify({
      question: params.question,
      sources: params.sources,
      config: {
        generator_model: params.generatorModel,
        verifier_model: params.verifierModel,
      },
    }),
  });

  if (!res.ok) {
    let code = `HTTP_${res.status}`;
    let message = `Audit request failed with status ${res.status}.`;
    try {
      const json = (await res.json()) as {
        error?: { code?: string; message?: string };
      };
      if (json.error?.code) code = json.error.code;
      if (json.error?.message) message = json.error.message;
    } catch {
      // ignore non-JSON error body
    }
    params.callbacks.onError?.({ code, message });
    return;
  }

  if (!res.body) {
    params.callbacks.onError?.({
      code: "EMPTY_STREAM",
      message: "Server did not return an event stream.",
    });
    return;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";
  let receivedTerminal = false;

  const dispatchBlock = (block: string) => {
    const trimmed = block.trim();
    if (!trimmed) return;
    const lines = trimmed.split(/\r?\n/);
    let eventName = "message";
    const dataLines: string[] = [];

    for (const line of lines) {
      if (line.startsWith("event:")) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith("data:")) {
        dataLines.push(line.slice(5).trim());
      }
    }

    if (dataLines.length === 0) return;
    const rawData = dataLines.join("\n");
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawData);
    } catch {
      params.callbacks.onError?.({
        code: "SSE_PARSE_ERROR",
        message: "Malformed JSON in SSE event stream.",
      });
      receivedTerminal = true;
      return;
    }

    if (eventName === "stage") {
      params.callbacks.onStage?.(
        parsed as { stage: string; message?: string; model?: string }
      );
    } else if (eventName === "answer") {
      params.callbacks.onAnswer?.(
        parsed as {
          answer_markdown: string;
          generator_model: string;
          latency_ms: number;
        }
      );
    } else if (eventName === "complete") {
      receivedTerminal = true;
      params.callbacks.onComplete?.(parsed as AuditResult);
    } else if (eventName === "error") {
      receivedTerminal = true;
      params.callbacks.onError?.(parsed as { code: string; message: string });
    }
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const normalized = buffer.replace(/\r\n/g, "\n");
      const parts = normalized.split("\n\n");
      buffer = parts.pop() ?? "";

      for (const part of parts) {
        dispatchBlock(part);
      }
    }

    buffer += decoder.decode();
    if (buffer.trim()) {
      dispatchBlock(buffer);
    }

    if (!receivedTerminal && !params.signal?.aborted) {
      params.callbacks.onError?.({
        code: "STREAM_INTERRUPTED",
        message: "Audit stream closed before completion.",
      });
    }
  } catch (err) {
    if (params.signal?.aborted) return;
    params.callbacks.onError?.({
      code: "CONNECTION_ERROR",
      message:
        err instanceof Error ? err.message : "Connection lost during audit stream.",
    });
  }
}
