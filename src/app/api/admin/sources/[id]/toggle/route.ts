import { NextRequest, NextResponse } from "next/server";
import { requireUser, AuthError } from "@/lib/auth/server";
import { getAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser("admin");
    const { id } = await params;
    const admin = getAdminClient();
    if (!admin) return NextResponse.json({ ok: false, error: "service_role_missing" }, { status: 503 });
    const { data: cur } = await admin.from("data_sources").select("enabled").eq("id", id).maybeSingle();
    if (!cur) return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
    const { error } = await admin.from("data_sources").update({ enabled: !cur.enabled, updated_at: new Date().toISOString() }).eq("id", id);
    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
    await admin.from("audit_log").insert({ actor: user.id, action: cur.enabled ? "disable" : "enable", target_table: "data_sources", target_id: id });
    return NextResponse.json({ ok: true, enabled: !cur.enabled });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ ok: false, error: e.reason }, { status: 403 });
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : "unknown" }, { status: 500 });
  }
}
