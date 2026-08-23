import { NextRequest, NextResponse } from "next/server";
import { requireUser, AuthError } from "@/lib/auth/server";
import { getAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser("admin");
    const { id } = await params;
    const body = await req.json();
    const admin = getAdminClient();
    if (!admin) return NextResponse.json({ ok: false, error: "service_role_missing" }, { status: 503 });

    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
    for (const k of ["label", "model_name", "base_url", "api_key", "max_tokens", "temperature", "enabled"]) {
      if (k in body) updates[k] = body[k];
    }
    const { error } = await admin.from("ai_models").update(updates as any).eq("id", id);
    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
    await admin.from("audit_log").insert({ actor: user.id, action: "update", target_table: "ai_models", target_id: id, payload: Object.keys(updates) });
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ ok: false, error: e.reason }, { status: 403 });
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : "unknown" }, { status: 500 });
  }
}

export async function DELETE(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser("admin");
    const { id } = await params;
    const admin = getAdminClient();
    if (!admin) return NextResponse.json({ ok: false, error: "service_role_missing" }, { status: 503 });
    const { error } = await admin.from("ai_models").delete().eq("id", id);
    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
    await admin.from("audit_log").insert({ actor: user.id, action: "delete", target_table: "ai_models", target_id: id });
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ ok: false, error: e.reason }, { status: 403 });
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : "unknown" }, { status: 500 });
  }
}
