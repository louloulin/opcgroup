import { NextRequest, NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { getAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

type Body = {
  mode: "sign-in" | "sign-up";
  email: string;
  password: string;
  displayName?: string;
};

export async function POST(req: NextRequest) {
  let body: Body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }
  const { mode, email, password, displayName } = body;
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

  if (mode === "sign-up") {
    const { data, error } = await server.auth.signUp({
      email,
      password,
      options: { data: { display_name: displayName } },
    });
    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
    return NextResponse.json({
      ok: true,
      mode: "sign-up",
      userId: data.user?.id ?? null,
      // Caller cannot self-elevate. Admin must provision the users row.
      needsProvisioning: true,
    });
  }

  const { data, error } = await server.auth.signInWithPassword({ email, password });
  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 401 });

  const admin = getAdminClient();
  if (!admin) {
    return NextResponse.json({ ok: false, error: "service_role_missing" }, { status: 503 });
  }
  const { data: profile } = await admin
    .from("users")
    .select("id,role")
    .eq("id", data.user.id)
    .maybeSingle();
  if (!profile) {
    return NextResponse.json({ ok: false, error: "未授权", needsProvisioning: true }, { status: 403 });
  }
  return NextResponse.json({ ok: true, mode: "sign-in", role: profile.role });
}
