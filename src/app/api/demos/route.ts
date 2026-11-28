import { NextResponse } from "next/server";
import { getDemoPacks } from "@/lib/proofly/demo-packs";

export async function GET() {
  const packs = await getDemoPacks();
  return NextResponse.json({ demos: packs });
}
