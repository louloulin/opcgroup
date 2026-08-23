import { NextRequest, NextResponse } from "next/server";
import { requireUser, AuthError } from "@/lib/auth/server";
import { getAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const VALID_PROVIDERS = ["openai", "anthropic", "deepseek", "minimax", "custom"] as const;

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser("admin");
    const body = await req.json();
    const admin = getAdminClient();
    if (!admin) return NextResponse.json({ ok: false, error: "service_role_missing" }, { status: 503 });

    if (!body.label || !body.provider || !body.model_name || !body.api_key) {
      return NextResponse.json({ ok: false, error: "missing_fields" }, { status: 400 });
    }
    if (!VALID_PROVIDERS.includes(body.provider)) {
      return NextResponse.json({ ok: false, error: "invalid_provider" }, { status: 400 });
    }

    // Upsert by (provider, model_name): if a row exists, update it; otherwise insert.
    // Preserves UUID + is_default state of the existing row to avoid breaking RPC getActiveAiModel.
    const { data: existing } = await admin
      .from("ai_models")
      .select("id,is_default,enabled")
      .eq("provider", body.provider)
      .eq("model_name", body.model_name)
      .maybeSingle();

    let data: { id: string };
    if (existing) {
      const upd = await admin.from("ai_models").update({
        label: body.label,
        base_url: body.base_url || null,
        api_key: body.api_key,
        max_tokens: Number(body.max_tokens) || 2048,
        temperature: Number(body.temperature) || 0,
        enabled: true,
      }).eq("id", existing.id).select("id").single();
      if (upd.error) return NextResponse.json({ ok: false, error: upd.error.message }, { status: 400 });
      data = upd.data as { id: string };
    } else {
      const ins = await admin.from("ai_models").insert({
        label: body.label,
        provider: body.provider,
        model_name: body.model_name,
        base_url: body.base_url || null,
        api_key: body.api_key,
        max_tokens: Number(body.max_tokens) || 2048,
        temperature: Number(body.temperature) || 0,
        is_default: false,
        enabled: true,
        created_by: user.id,
      }).select("id").single();
      if (ins.error) return NextResponse.json({ ok: false, error: ins.error.message }, { status: 400 });
      data = ins.data as { id: string };
    }

    if (body.is_default) {
      await admin.rpc("set_active_ai_model" as never, { p_id: data.id } as never).then(
        () => null,
        async () => {
          // Fallback: do it manually if the RPC isn't installed
          await admin.from("ai_models").update({ is_default: false }).neq("id", data.id);
          await admin.from("ai_models").update({ is_default: true }).eq("id", data.id);
        },
      );
    }
    await admin.from("audit_log").insert({
      actor: user.id,
      action: existing ? "update" : "insert",
      target_table: "ai_models",
      target_id: data.id,
      payload: { label: body.label, provider: body.provider },
    });
    return NextResponse.json({ ok: true, id: data.id });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ ok: false, error: e.reason }, { status: 403 });
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : "unknown" }, { status: 500 });
  }
}
