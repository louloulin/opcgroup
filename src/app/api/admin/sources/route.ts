import { NextRequest, NextResponse } from "next/server";
import { requireUser, AuthError } from "@/lib/auth/server";
import { getAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser("admin");
    const body = await req.json();
    const admin = getAdminClient();
    if (!admin) return NextResponse.json({ ok: false, error: "service_role_missing" }, { status: 503 });
    if (!body.name || !body.kind || !body.url) return NextResponse.json({ ok: false, error: "missing_fields" }, { status: 400 });
    const config = { ...(body.config ?? {}), url: body.url };
    const { data, error } = await admin.from("data_sources").insert({
      name: body.name,
      kind: body.kind,
      target_type: body.target_type ?? "product",
      config,
      enabled: false,
      created_by: user.id,
    }).select("id").single();
    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
    await admin.from("audit_log").insert({ actor: user.id, action: "insert", target_table: "data_sources", target_id: data?.id, payload: { name: body.name } });
    return NextResponse.json({ ok: true, id: data?.id });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ ok: false, error: e.reason }, { status: 403 });
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : "unknown" }, { status: 500 });
  }
}
