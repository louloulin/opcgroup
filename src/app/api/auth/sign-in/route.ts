import { NextRequest, NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { rateLimitResponse } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

/**
 * POST /api/auth/sign-in
 *
 * 普通用户登录（不要求 admin 预开通）。任何 Supabase Auth 注册的邮箱都可登录。
 * 首次登录自动在 public.users 插入 role='viewer' 行。
 */
export async function POST(req: NextRequest) {
  const limited = rateLimitResponse(req);
  if (limited) return limited;
  let body: { email?: string; password?: string; displayName?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }
  const { email, password, displayName } = body;
  if (!email || !password) {
    return NextResponse.json({ ok: false, error: "missing_credentials" }, { status: 400 });
  }
  if (password.length < 8) {
    return NextResponse.json({ ok: false, error: "password_too_short" }, { status: 400 });
  }

  const server = await createServerSupabase();
  if (!server) {
    return NextResponse.json({ ok: false, error: "supabase_not_configured" }, { status: 503 });
  }

  const { data, error } = await server.auth.signInWithPassword({ email, password });
  if (error || !data.user) {
    return NextResponse.json({ ok: false, error: error?.message ?? "invalid_credentials" }, { status: 401 });
  }

  const admin = getAdminClient();
  if (!admin) {
    return NextResponse.json({ ok: false, error: "service_role_missing" }, { status: 503 });
  }
  let role: "viewer" | "editor" | "admin" = "viewer";
  const { data: profile } = await admin
    .from("users")
    .select("id,role,display_name")
    .eq("id", data.user.id)
    .maybeSingle();
  if (!profile) {
    const { data: created, error: insErr } = await admin
      .from("users")
      .insert({
        id: data.user.id,
        email: data.user.email ?? email,
        role: "viewer",
        display_name: displayName || (data.user.user_metadata?.display_name as string) || null,
      })
      .select("role")
      .single();
    if (insErr) {
      return NextResponse.json({ ok: false, error: `provisioning_failed: ${insErr.message}` }, { status: 500 });
    }
    role = (created?.role as typeof role) ?? "viewer";
  } else {
    role = (profile.role as typeof role) ?? "viewer";
    if (!profile.display_name && displayName) {
      await admin.from("users").update({ display_name: displayName }).eq("id", data.user.id);
    }
  }

  return NextResponse.json({ ok: true, mode: "sign-in", userId: data.user.id, role });
}
