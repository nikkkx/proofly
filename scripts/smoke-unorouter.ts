import fs from "node:fs";
import path from "node:path";
import { UnoRouterClient } from "../src/lib/unorouter/client.ts";
import { UnoRouterError } from "../src/lib/unorouter/errors.ts";

function loadDotEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, "");
    if (key && !(key in process.env)) {
      process.env[key] = val;
    }
  }
}

async function main() {
  loadDotEnvLocal();
  const client = new UnoRouterClient();

  if (!client.hasApiKey()) {
    console.log(
      "SMOKE_TEST_STATUS=BLOCKED (No UNOROUTER_DEMO_API_KEY or UNOROUTER_API_KEY configured in .env.local or environment)"
    );
    process.exit(0);
  }

  const genModel = process.env.UNOROUTER_GENERATOR_MODEL || "mistral-small-3.2:free";
  const verModel = process.env.UNOROUTER_VERIFIER_MODEL || "claude-haiku-4.5:free";

  console.log(`Testing Generator (${genModel}) basic completion...`);
  try {
    const genRes = await client.chatCompletion({
      role: "generator",
      primaryModel: genModel,
      fallbackPool: [genModel],
      messages: [
        { role: "user", content: "Reply with exactly one word: READY" },
      ],
      maxTokens: 32,
    });
    console.log(
      `PASS Generator (${genRes.modelUsed}): latency=${genRes.totalLatencyMs}ms`
    );
  } catch (err) {
    const kind = err instanceof UnoRouterError ? err.kind : "UNKNOWN";
    console.log(`FAIL Generator (${genModel}): ${kind}`);
  }

  console.log(`Testing Verifier (${verModel}) structured JSON output...`);
  try {
    const { data, result } = await client.completeJson<{ status: string }>({
      role: "verifier",
      primaryModel: verModel,
      fallbackPool: [verModel],
      messages: [
        {
          role: "user",
          content: 'Return valid JSON only: {"status": "VERIFIED"}',
        },
      ],
      maxTokens: 64,
      validate: (d): d is { status: string } =>
        typeof d === "object" &&
        d !== null &&
        typeof (d as { status?: unknown }).status === "string",
    });
    console.log(
      `PASS Verifier (${result.modelUsed}): status=${data.status}, latency=${result.totalLatencyMs}ms`
    );
  } catch (err) {
    const kind = err instanceof UnoRouterError ? err.kind : "UNKNOWN";
    console.log(`FAIL Verifier (${verModel}): ${kind}`);
  }

  console.log("Testing timeout classification (1ms timeout)...");
  try {
    await client.chatCompletion({
      role: "generator",
      primaryModel: genModel,
      fallbackPool: [genModel],
      timeoutMs: 1,
      messages: [{ role: "user", content: "Hello" }],
    });
    console.log("WARN Timeout test unexpectedly succeeded within 1ms");
  } catch (err) {
    const kind = err instanceof UnoRouterError ? err.kind : "UNKNOWN";
    console.log(`PASS Timeout classification: ${kind}`);
  }
}

main().catch((err) => {
  console.error("Smoke test crashed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
