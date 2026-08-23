import { NextRequest, NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { logError } from "@/lib/observability/log";

export const dynamic = "force-dynamic";

/**
 * PATCH /api/auth/profile
 * Update user profile: display_name, LLM preferences (stored in user_metadata)
 */
export async function PATCH(req: NextRequest) {
  const server = await createServerSupabase();
  if (!server) return NextResponse.json({ error: "supabase_not_configured" }, { status: 503 });

  const { data: { user } } = await server.auth.getUser();
  if (!user) return NextResponse.json({ error: "not_authenticated" }, { status: 401 });

  const body = await req.json().catch(() => ({})) as {
    display_name?: string;
    preferred_provider?: string;
    preferred_model?: string;
    preferred_api_key?: string;
    preferred_base_url?: string;
  };

  const metaUpdates: Record<string, unknown> = {};

  if (body.display_name !== undefined) {
    metaUpdates.display_name = body.display_name;
  }
  if (body.preferred_provider !== undefined) {
    metaUpdates.preferred_provider = body.preferred_provider;
  }
  if (body.preferred_model !== undefined) {
    metaUpdates.preferred_model = body.preferred_model;
  }
  if (body.preferred_api_key !== undefined) {
    metaUpdates.preferred_api_key = body.preferred_api_key;
  }
  if (body.preferred_base_url !== undefined) {
    metaUpdates.preferred_base_url = body.preferred_base_url;
  }

  // Update auth user metadata
  if (Object.keys(metaUpdates).length > 0) {
    const { error: authError } = await server.auth.updateUser({
      data: metaUpdates,
    });
    if (authError) {
      return NextResponse.json({ error: authError.message }, { status: 400 });
    }
  }

  // Update public.users display_name
  if (body.display_name !== undefined) {
    const { createClient } = await import("@supabase/supabase-js");
    const admin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { persistSession: false, autoRefreshToken: false } }
    );
    await admin.from("users").update({ display_name: body.display_name }).eq("id", user.id);
  }

  return NextResponse.json({ ok: true });
}

/**
 * GET /api/auth/profile — return current user profile + LLM prefs
 */
export async function GET() {
  const server = await createServerSupabase();
  if (!server) return NextResponse.json({ error: "supabase_not_configured" }, { status: 503 });

  const { data: { user } } = await server.auth.getUser();
  if (!user) return NextResponse.json({ error: "not_authenticated" }, { status: 401 });

  const meta = user.user_metadata || {};

  // Get role from public.users
  let role = "viewer";
  try {
    const { createClient } = await import("@supabase/supabase-js");
    const admin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { persistSession: false, autoRefreshToken: false } }
    );
    const { data: profile } = await admin.from("users").select("role").eq("id", user.id).maybeSingle();
    if (profile?.role) role = profile.role;
  } catch (e) {
    logError("auth/profile/roleLookup", e, { userId: user.id });
  }

  return NextResponse.json({
    ok: true,
    profile: {
      id: user.id,
      email: user.email,
      display_name: meta.display_name || null,
      preferred_provider: meta.preferred_provider || "openai",
      preferred_model: meta.preferred_model || "",
      preferred_api_key: meta.preferred_api_key ? "••••" + String(meta.preferred_api_key).slice(-4) : "",
      preferred_base_url: meta.preferred_base_url || "",
      role,
    },
  });
}
