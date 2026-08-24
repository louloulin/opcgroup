import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/**
 * POST /api/v1/community/notes/[id]/comments
 * Body: { author_id, body }
 * GET  /api/v1/community/notes/[id]/comments?limit=20&offset=0
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const sb = getAdminClient();
  if (!sb) return NextResponse.json({ error: "supabase_not_configured" }, { status: 503 });

  let body: Record<string, unknown>;
  try { body = await req.json(); }
  catch { return NextResponse.json({ error: "invalid_json" }, { status: 400 }); }

  const authorId = typeof body.author_id === "string" ? body.author_id.trim() : "";
  const text = typeof body.body === "string" ? body.body.trim() : "";
  if (!authorId) return NextResponse.json({ error: "author_id required" }, { status: 400 });
  if (!text || text.length > 4000) {
    return NextResponse.json({ error: "body length must be 1..4000" }, { status: 400 });
  }

  const { data: note } = await sb.from("community_notes" as never).select("id" as never).eq("id" as never, id as never).maybeSingle();
  if (!note) return NextResponse.json({ error: "note_not_found" }, { status: 404 });

  const { data, error } = await sb
    .from("community_comments" as never)
    .insert({ note_id: id, author_id: authorId, body: text } as never)
    .select("*" as never)
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ comment: data }, { status: 201 });
}

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const sb = getAdminClient();
  if (!sb) return NextResponse.json({ error: "supabase_not_configured" }, { status: 503 });

  const url = new URL(req.url);
  const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit") ?? 20)));
  const offset = Math.max(0, Number(url.searchParams.get("offset") ?? 0));

  const { data, error } = await sb
    .from("community_comments" as never)
    .select("*" as never)
    .eq("note_id" as never, id as never)
    .order("created_at" as never, { ascending: false } as never)
    .range(offset, offset + limit - 1);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ comments: data ?? [], total: data?.length ?? 0 });
}
