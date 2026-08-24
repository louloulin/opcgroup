import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/**
 * POST   /api/v1/community/notes/[id]/collect   Body: { user_id }
 * DELETE /api/v1/community/notes/[id]/collect   Body: { user_id }
 *
 * 复用 community_collections 表。维护 community_notes.collect_count。
 */
async function handle(req: Request, ctx: { params: Promise<{ id: string }> }, mode: "add" | "remove") {
  const { id } = await ctx.params;
  const sb = getAdminClient();
  if (!sb) return NextResponse.json({ error: "supabase_not_configured" }, { status: 503 });

  let body: Record<string, unknown>;
  try { body = await req.json(); }
  catch { return NextResponse.json({ error: "invalid_json" }, { status: 400 }); }
  const userId = typeof body.user_id === "string" ? body.user_id.trim() : "";
  if (!userId) return NextResponse.json({ error: "user_id required" }, { status: 400 });

  const { data: existing } = await sb
    .from("community_collections" as never)
    .select("id" as never)
    .eq("user_id" as never, userId as never)
    .eq("note_id" as never, id as never)
    .maybeSingle();

  if (mode === "add") {
    if (existing) return NextResponse.json({ collected: true });
    const { error: insErr } = await sb
      .from("community_collections" as never)
      .insert({ user_id: userId, note_id: id } as never);
    if (insErr) return NextResponse.json({ error: insErr.message }, { status: 500 });
    const { data: note } = await sb.from("community_notes" as never).select("collect_count" as never).eq("id" as never, id as never).single();
    if (note) {
      await sb.from("community_notes" as never)
        .update({ collect_count: ((note as { collect_count?: number }).collect_count ?? 0) + 1 } as never)
        .eq("id" as never, id as never);
    }
    return NextResponse.json({ collected: true });
  }
  if (!existing) return NextResponse.json({ collected: false });
  const { error: delErr } = await sb
    .from("community_collections" as never)
    .delete()
    .eq("user_id" as never, userId as never)
    .eq("note_id" as never, id as never);
  if (delErr) return NextResponse.json({ error: delErr.message }, { status: 500 });
  const { data: note } = await sb.from("community_notes" as never).select("collect_count" as never).eq("id" as never, id as never).single();
  if (note) {
    await sb.from("community_notes" as never)
      .update({ collect_count: Math.max(0, ((note as { collect_count?: number }).collect_count ?? 0) - 1) } as never)
      .eq("id" as never, id as never);
  }
  return NextResponse.json({ collected: false });
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(req, ctx, "add");
}
export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(req, ctx, "remove");
}
