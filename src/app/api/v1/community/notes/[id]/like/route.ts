import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/**
 * POST /api/v1/community/notes/[id]/like
 * Toggle like. Body: { user_id }
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const sb = getAdminClient();
  if (!sb) return NextResponse.json({ error: "supabase_not_configured" }, { status: 503 });

  let body: Record<string, unknown>;
  try { body = await req.json(); }
  catch { return NextResponse.json({ error: "invalid_json" }, { status: 400 }); }

  const { user_id } = body;
  if (!user_id || typeof user_id !== "string") {
    return NextResponse.json({ error: "user_id required" }, { status: 400 });
  }

  // toggle: check existing
  const { data: existing } = await sb
    .from("community_likes")
    .select("*")
    .eq("user_id", user_id)
    .eq("note_id", id)
    .maybeSingle();

  if (existing) {
    await sb.from("community_likes").delete().eq("user_id", user_id).eq("note_id", id);
    await sb.rpc?.("decrement_like_count", { note_id: id }).then(() => null).catch(() => null);
    // fallback: simple decrement
    const { data: note } = await sb.from("community_notes").select("like_count").eq("id", id).single();
    if (note) {
      await sb.from("community_notes")
        .update({ like_count: Math.max(0, (note.like_count ?? 0) - 1) })
        .eq("id", id);
    }
    return NextResponse.json({ liked: false });
  } else {
    await sb.from("community_likes").insert({ user_id, note_id: id });
    const { data: note } = await sb.from("community_notes").select("like_count").eq("id", id).single();
    if (note) {
      await sb.from("community_notes")
        .update({ like_count: (note.like_count ?? 0) + 1 })
        .eq("id", id);
    }
    return NextResponse.json({ liked: true });
  }
}
