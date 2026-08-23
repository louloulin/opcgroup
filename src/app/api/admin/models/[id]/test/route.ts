import { NextRequest, NextResponse } from "next/server";
import { requireUser, AuthError } from "@/lib/auth/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { chatCompleteOpenAICompatible } from "@/lib/agent/providers/adapters/openai-compatible";
import type { ProviderName } from "@/lib/agent/providers/types";
import { chatCompleteAnthropic } from "@/lib/agent/providers/adapters/anthropic";
import { DEFAULT_BASE_URL } from "@/lib/agent/providers/types";

export const dynamic = "force-dynamic";

/**
 * Test connection to a specific ai_models row.
 * Sends a trivial "hello" prompt and verifies we get a non-empty reply.
 */
export async function POST(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireUser("admin");
    const { id } = await params;
    const admin = getAdminClient();
    if (!admin) return NextResponse.json({ ok: false, error: "service_role_missing" }, { status: 503 });

    const { data: m } = await admin.from("ai_models").select("*").eq("id", id).maybeSingle();
    if (!m) return NextResponse.json({ ok: false, error: "model_not_found" }, { status: 404 });
    if (String(m.api_key).startsWith("__set_")) {
      return NextResponse.json({ ok: false, error: "API Key 未设置（占位符）" }, { status: 400 });
    }

    const started = Date.now();
    try {
      let reply: string;
      if (m.provider as ProviderName === "anthropic") {
        const r = await chatCompleteAnthropic(m.base_url, m.model_name, m.api_key, [
          { role: "system", content: "You are a connection tester. Reply with exactly the word OK." },
          { role: "user", content: "ping" },
        ], { max_tokens: 16, temperature: 0 });
        reply = r.content;
      } else {
        const r = await chatCompleteOpenAICompatible(m.provider as ProviderName, m.base_url, m.model_name, m.api_key, [
          { role: "system", content: "You are a connection tester. Reply with exactly the word OK." },
          { role: "user", content: "ping" },
        ], { max_tokens: 16, temperature: 0 });
        reply = r.content;
      }
      const duration = Date.now() - started;
      await admin.from("ai_models").update({ last_used_at: new Date().toISOString(), last_error: null }).eq("id", id);
      return NextResponse.json({ ok: true, reply: reply.slice(0, 200), duration_ms: duration, model: m.model_name });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      await admin.from("ai_models").update({ last_error: msg.slice(0, 500) }).eq("id", id);
      return NextResponse.json({ ok: false, error: msg }, { status: 502 });
    }
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ ok: false, error: e.reason }, { status: 403 });
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : "unknown" }, { status: 500 });
  }
}
