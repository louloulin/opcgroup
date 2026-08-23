import { NextRequest, NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { getCurrentUser } from "@/lib/auth/server";

export const dynamic = "force-dynamic";

/**
 * PATCH /api/admin/users/[id]
 *
 * Admin-only. Update a user's role and/or display_name.
 * Body: { role?: "admin"|"editor"|"viewer", display_name?: string }
 *
 * Self-demotion guard: an admin cannot demote themselves (would lock the system).
 */
export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const me = await getCurrentUser();
  if (!me || me.role !== "admin") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const { id } = await ctx.params;
  let body: { role?: string; display_name?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const validRoles = ["admin", "editor", "viewer"];
  if (body.role && !validRoles.includes(body.role)) {
    return NextResponse.json({ error: "invalid_role" }, { status: 400 });
  }

  // Self-demotion guard
  if (id === me.id && body.role && body.role !== "admin") {
    return NextResponse.json({ error: "cannot_demote_self" }, { status: 400 });
  }

  const admin = getAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "service_role_missing" }, { status: 503 });
  }

  const update: Record<string, string> = {};
  if (body.role) update.role = body.role;
  if (typeof body.display_name === "string") update.display_name = body.display_name;

  if (Object.keys(update).length === 0) {
    return NextResponse.json({ error: "no_changes" }, { status: 400 });
  }

  const { data, error } = await admin
    .from("users")
    .update(update as any)
    .eq("id", id)
    .select("id,email,role,display_name")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Audit
  await admin.from("audit_log").insert({
    actor: me.id,
    action: body.role && body.role !== "viewer" ? "promote" : "update",
    target_table: "users",
    target_id: id,
    payload: update,
  });

  return NextResponse.json({ ok: true, user: data });
}
