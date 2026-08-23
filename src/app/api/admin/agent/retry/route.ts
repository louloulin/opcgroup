import { NextRequest, NextResponse } from "next/server";
import { getAgent } from "@/mastra";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const { sourceId } = await req.json();
    if (!sourceId || typeof sourceId !== "string") {
      return NextResponse.json({ error: "sourceId required" }, { status: 400 });
    }
    // Trigger the discover workflow
    const agent = await getAgent("opc-discovery-agent");
    void agent; // reserved
    // Fallback: call orchestrator via dynamic import
    const { runAgent } = await import("@/lib/agent/orchestrator");
    const result = await (runAgent as (id: string) => Promise<unknown>)(sourceId);
    return NextResponse.json({ ok: true, result });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
