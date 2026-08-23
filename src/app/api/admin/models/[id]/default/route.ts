import { NextRequest, NextResponse } from "next/server";
import { requireUser, AuthError } from "@/lib/auth/server";
import { getAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/**
 * PATCH /api/admin/models/[id]/default
 *
 * Set is_default=true on a model row. Invariant: there must always be
 * at least one row with `is_default=true AND enabled=true AND api_key`
 * that's a real key (not a `__set_*` placeholder). The pre-check below
 * counts *other* real defaults and refuses the PATCH if (a) the target
 * row itself is placeholder/empty AND (b) zero other rows would remain
 * real+default after the unset step. Pairs with task 4.1.
 */
export async function POST(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser("admin");
    const { id } = await params;
    const admin = getAdminClient();
    if (!admin) return NextResponse.json({ ok: false, error: "service_role_missing" }, { status: 503 });

    // 1) Read the target row to see if its key is real.
    const { data: target, error: tErr } = await admin
      .from("ai_models")
      .select("id, api_key, enabled")
      .eq("id", id)
      .maybeSingle();
    if (tErr) return NextResponse.json({ ok: false, error: tErr.message }, { status: 400 });
    if (!target) return NextResponse.json({ ok: false, error: "model_not_found" }, { status: 404 });

    const isRealKey = !!target.api_key && !target.api_key.startsWith("__set_");

    // 2) Count OTHER rows that are currently real + default + enabled.
    //    We exclude the target itself so we can detect "this is the only
    //    real default and you're about to un-default it" before step 3.
    let otherRealDefaults = 0;
    if (!isRealKey) {
      const { count, error: cErr } = await admin
        .from("ai_models")
        .select("id", { count: "exact", head: true })
        .eq("is_default", true)
        .eq("enabled", true)
        .not("api_key", "like", "__set_%")
        .neq("id", id);
      if (cErr) return NextResponse.json({ ok: false, error: cErr.message }, { status: 400 });
      otherRealDefaults = count ?? 0;
    }
    if (!isRealKey && otherRealDefaults === 0) {
      return NextResponse.json(
        {
          ok: false,
          error: "no_other_real_default_exists",
          hint: "至少需要 1 个真实 API key 的默认模型；请先在另一行配置真 key 再切换。",
        },
        { status: 409 },
      );
    }

    // 3) Unset all defaults, then set this one.
    const { error: e1 } = await admin.from("ai_models").update({ is_default: false, updated_at: new Date().toISOString() }).neq("id", id);
    if (e1) return NextResponse.json({ ok: false, error: e1.message }, { status: 400 });
    const { error: e2 } = await admin.from("ai_models").update({ is_default: true, enabled: true, updated_at: new Date().toISOString() }).eq("id", id);
    if (e2) return NextResponse.json({ ok: false, error: e2.message }, { status: 400 });
    await admin.from("audit_log").insert({ actor: user.id, action: "set_default", target_table: "ai_models", target_id: id });
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ ok: false, error: e.reason }, { status: 403 });
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : "unknown" }, { status: 500 });
  }
}
