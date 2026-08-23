import { NextRequest, NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { rateLimitResponse } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

/**
 * POST /api/auth/sign-up
 *
 * 自助注册：创建 Supabase Auth 账号 + 立即在 public.users 插入 role='viewer'。
 * 与 /api/admin/auth sign-up 不同：本路由完成后立即可登录（不需要 admin 预开通）。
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

  const { data, error } = await server.auth.signUp({
    email,
    password,
    options: { data: { display_name: displayName ?? null } },
  });
  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
  }
  if (!data.user) {
    return NextResponse.json({ ok: false, error: "signup_failed" }, { status: 500 });
  }

  const admin = getAdminClient();
  if (admin) {
    const { error: insErr } = await admin
      .from("users")
      .upsert(
        {
          id: data.user.id,
          email: data.user.email ?? email,
          role: "viewer",
          display_name: displayName ?? (data.user.user_metadata?.display_name as string) ?? null,
        },
        { onConflict: "id" }
      );
    if (insErr) {
      return NextResponse.json({ ok: false, error: `provisioning_failed: ${insErr.message}` }, { status: 500 });
    }
  }

  const mode = data.session ? "sign-in" : "sign-up";
  return NextResponse.json({ ok: true, mode, userId: data.user.id, role: "viewer" });
}
