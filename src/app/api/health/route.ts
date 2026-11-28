import { NextResponse } from "next/server";
import { resolveUnoRouterBaseUrl } from "@/lib/unorouter/models";

export async function GET() {
  const demoKeyConfigured = Boolean(
    process.env.UNOROUTER_DEMO_API_KEY?.trim() ||
      process.env.UNOROUTER_API_KEY?.trim()
  );

  return NextResponse.json({
    status: "ok",
    demo_key_configured: demoKeyConfigured,
    unorouter_base_url: resolveUnoRouterBaseUrl(),
  });
}
