import { NextRequest, NextResponse } from "next/server";
import { getAgent } from "@/mastra";
import { requireAdmin } from "@/lib/auth/guard";
import { recordAudit } from "@/lib/audit/record";
import { logError } from "@/lib/observability/log";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const guard = await requireAdmin(req);
  if (guard instanceof NextResponse) return guard;
  let body: { sourceId?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const { sourceId } = body;
  if (!sourceId || typeof sourceId !== "string") {
    return NextResponse.json({ error: "sourceId required" }, { status: 400 });
  }
  try {
    // Trigger the discover workflow
    const agent = await getAgent("opc-discovery-agent");
    void agent; // reserved
    // Fallback: call orchestrator via dynamic import
    const { runAgent } = await import("@/lib/agent/orchestrator");
    const result = await (runAgent as (id: string) => Promise<unknown>)(sourceId);
    await recordAudit({
      subjectKind: "user",
      subjectId: guard.id,
      action: "admin.agent_retry",
      targetKind: "data_source",
      targetId: sourceId,
      req,
    });
    return NextResponse.json({ ok: true, result });
  } catch (e) {
    logError("admin/agent/retry", e, { sourceId });
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
