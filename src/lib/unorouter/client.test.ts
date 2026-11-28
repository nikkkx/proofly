import { describe, expect, it } from "vitest";
import { UnoRouterClient, parseRetryAfterMs } from "./client";
import { sanitizeErrorMessage, UnoRouterError } from "./errors";

describe("parseRetryAfterMs", () => {
  it("parses numeric seconds into milliseconds", () => {
    expect(parseRetryAfterMs("2")).toBe(2000);
    expect(parseRetryAfterMs("0.5")).toBe(500);
    expect(parseRetryAfterMs(null)).toBeUndefined();
  });
});

describe("sanitizeErrorMessage", () => {
  it("redacts bearer tokens and sk- keys", () => {
    const raw = "Auth failed for Bearer secret_token_123 and sk-abcdefgh12345678";
    const cleaned = sanitizeErrorMessage(raw);
    expect(cleaned).not.toContain("secret_token_123");
    expect(cleaned).not.toContain("sk-abcdefgh12345678");
    expect(cleaned).toContain("Bearer [REDACTED]");
    expect(cleaned).toContain("sk-[REDACTED]");
  });
});

describe("UnoRouterClient", () => {
  it("throws MISSING_KEY when no key is configured", async () => {
    const client = new UnoRouterClient({ apiKey: "" });
    await expect(
      client.chatCompletion({
        role: "generator",
        messages: [{ role: "user", content: "hi" }],
      })
    ).rejects.toMatchObject({ kind: "MISSING_KEY" });
  });

  it("classifies 401 as AUTHENTICATION without burning fallback pool", async () => {
    let calls = 0;
    const client = new UnoRouterClient({
      apiKey: "test-key",
      fetchImpl: async () => {
        calls++;
        return new Response("Invalid Bearer sk-secretkey999", { status: 401 });
      },
    });

    await expect(
      client.chatCompletion({
        role: "generator",
        messages: [{ role: "user", content: "hi" }],
      })
    ).rejects.toMatchObject({
      kind: "AUTHENTICATION",
      statusCode: 401,
    });
    expect(calls).toBe(1);
  });

  it("rotates on 403 MODEL_ACCESS_DENIED (e.g. consent_required) to next model", async () => {
    const modelsCalled: string[] = [];
    const client = new UnoRouterClient({
      apiKey: "test-key",
      fetchImpl: async (_url, init) => {
        const body = JSON.parse(String(init?.body)) as { model: string };
        modelsCalled.push(body.model);
        if (modelsCalled.length === 1) {
          return new Response('{"error":{"code":"consent_required"}}', { status: 403 });
        }
        return new Response(
          JSON.stringify({ choices: [{ message: { content: "ok" } }] }),
          { status: 200 }
        );
      },
    });

    const res = await client.chatCompletion({
      role: "generator",
      fallbackPool: ["qwen3.8-27b:free", "mistral-small-3.2:free"],
      messages: [{ role: "user", content: "hi" }],
    });
    expect(modelsCalled).toEqual(["qwen3.8-27b:free", "mistral-small-3.2:free"]);
    expect(res.modelUsed).toBe("mistral-small-3.2:free");
    expect(res.fallbackUsed).toBe(true);
  });

  it("waits on short Retry-After 429 and succeeds on retry", async () => {
    let calls = 0;
    let sleptMs = 0;
    const client = new UnoRouterClient({
      apiKey: "test-key",
      maxRetryAfterWaitMs: 3000,
      sleepImpl: async (ms) => {
        sleptMs += ms;
      },
      fetchImpl: async () => {
        calls++;
        if (calls === 1) {
          return new Response("rate limited", {
            status: 429,
            headers: { "retry-after": "1" },
          });
        }
        return new Response(
          JSON.stringify({
            choices: [{ message: { content: "ok" } }],
          }),
          { status: 200 }
        );
      },
    });

    const res = await client.chatCompletion({
      role: "generator",
      messages: [{ role: "user", content: "hi" }],
    });

    expect(res.content).toBe("ok");
    expect(res.fallbackUsed).toBe(false);
    expect(sleptMs).toBe(1000);
    expect(res.attempts).toHaveLength(2);
  });

  it("rotates to fallback model immediately when Retry-After exceeds max wait", async () => {
    const modelsCalled: string[] = [];
    const client = new UnoRouterClient({
      apiKey: "test-key",
      maxRetryAfterWaitMs: 2000,
      fetchImpl: async (_url, init) => {
        const body = JSON.parse(String(init?.body)) as { model: string };
        modelsCalled.push(body.model);
        if (modelsCalled.length === 1) {
          return new Response("rate limited", {
            status: 429,
            headers: { "retry-after": "30" },
          });
        }
        return new Response(
          JSON.stringify({
            choices: [{ message: { content: "fallback ok" } }],
          }),
          { status: 200 }
        );
      },
    });

    const res = await client.chatCompletion({
      role: "verifier",
      fallbackPool: ["solar-mini-4:free", "gemma-4-26b:free"],
      messages: [{ role: "user", content: "verify" }],
    });

    expect(modelsCalled).toEqual(["solar-mini-4:free", "gemma-4-26b:free"]);
    expect(res.modelUsed).toBe("gemma-4-26b:free");
    expect(res.fallbackUsed).toBe(true);
  });

  it("handles request timeout and rotates to next model", async () => {
    let calls = 0;
    const client = new UnoRouterClient({
      apiKey: "test-key",
      timeoutMs: 25,
      fetchImpl: async (_url, init) => {
        calls++;
        if (calls === 1) {
          return new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener("abort", () => {
              const err = new Error("aborted");
              err.name = "AbortError";
              reject(err);
            });
          });
        }
        return new Response(
          JSON.stringify({ choices: [{ message: { content: "recovered" } }] }),
          { status: 200 }
        );
      },
    });

    const res = await client.chatCompletion({
      role: "generator",
      fallbackPool: ["qwen3.8-27b:free", "qwen3.8-flash:free"],
      messages: [{ role: "user", content: "hi" }],
    });

    expect(res.content).toBe("recovered");
    expect(res.attempts[0]?.errorKind).toBe("TIMEOUT");
    expect(res.fallbackUsed).toBe(true);
  });

  it("parses structured JSON and rejects invalid JSON", async () => {
    const okClient = new UnoRouterClient({
      apiKey: "test-key",
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            choices: [{ message: { content: "```json\n{\"ok\":true}\n```" } }],
          }),
          { status: 200 }
        ),
    });

    const { data } = await okClient.completeJson<{ ok: boolean }>({
      role: "verifier",
      messages: [{ role: "user", content: "json" }],
      validate: (d): d is { ok: boolean } =>
        typeof d === "object" && d !== null && (d as { ok?: unknown }).ok === true,
    });
    expect(data.ok).toBe(true);

    const badClient = new UnoRouterClient({
      apiKey: "test-key",
      fetchImpl: async () =>
        new Response(
          JSON.stringify({ choices: [{ message: { content: "not json" } }] }),
          { status: 200 }
        ),
    });

    await expect(
      badClient.completeJson({
        role: "verifier",
        messages: [{ role: "user", content: "json" }],
      })
    ).rejects.toBeInstanceOf(UnoRouterError);
  });
});
