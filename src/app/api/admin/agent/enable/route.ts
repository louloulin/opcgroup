import { NextRequest, NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/auth/guard";
import { recordAudit } from "@/lib/audit/record";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const guard = await requireAdmin(req);
  if (guard instanceof NextResponse) return guard;
  const admin = getAdminClient();
  if (!admin) return NextResponse.json({ error: "no admin client" }, { status: 500 });
  let body: { sourceId?: unknown; enabled?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const { sourceId, enabled } = body;
  if (!sourceId || typeof sourceId !== "string" || typeof enabled !== "boolean") {
    return NextResponse.json({ error: "sourceId (string) + enabled (boolean) required" }, { status: 400 });
  }
  const { error } = await admin.from("data_sources").update({ enabled }).eq("id", sourceId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  await recordAudit({
    subjectKind: "user",
    subjectId: guard.id,
    action: "admin.agent_enable",
    targetKind: "data_source",
    targetId: sourceId,
    metadata: { enabled },
    req,
  });
  return NextResponse.json({ ok: true });
}
