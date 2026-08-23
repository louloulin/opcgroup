import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { requireUser } from "@/lib/auth/guard";
import { recordAudit } from "@/lib/audit/record";
import { likePattern } from "@/lib/supabase/escape";

export const dynamic = "force-dynamic";

/**
 * GET /api/v1/community/notes
 * List community notes (xiaohongshu-style).
 * Public read.
 *
 * Query params:
 *   - topic: filter by topic
 *   - author_id: filter by author
 *   - search: full-text in title/body
 *   - limit: 1-50 (default 20)
 *   - offset: pagination
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const topic = url.searchParams.get("topic");
  const author_id = url.searchParams.get("author_id");
  const search = url.searchParams.get("search");
  const limit = Math.min(50, Math.max(1, Number(url.searchParams.get("limit")) || 20));
  const offset = Math.max(0, Number(url.searchParams.get("offset")) || 0);

  const sb = getAdminClient();
  if (!sb) return NextResponse.json({ error: "supabase_not_configured" }, { status: 503 });

  let query = sb
    .from("community_notes")
    .select("*")
    .eq("visibility", "public")
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (topic) query = query.eq("topic", topic);
  if (author_id) query = query.eq("author_id", author_id);
  if (search) {
    const pattern = likePattern(search, "contains");
    query = query.or(`title.ilike.${pattern},body.ilike.${pattern}`);
  }

  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({
    notes: data ?? [],
    pagination: { limit, offset, has_more: (data?.length ?? 0) === limit },
  });
}

/**
 * POST /api/v1/community/notes
 * Publish a new note.
 */
export async function POST(req: Request) {
  const guard = await requireUser(req);
  if (guard instanceof NextResponse) return guard;
  const sb = getAdminClient();
  if (!sb) return NextResponse.json({ error: "supabase_not_configured" }, { status: 503 });

  let body: Record<string, unknown>;
  try { body = await req.json(); }
  catch { return NextResponse.json({ error: "invalid_json" }, { status: 400 }); }

  const { title, body: noteBody, images, cover_image, topic, tags, visibility } = body;

  if (!noteBody || typeof noteBody !== "string" || noteBody.length < 5) {
    return NextResponse.json({ error: "body required, min 5 chars" }, { status: 400 });
  }

  const row = {
    author_id: guard.id,
    title: typeof title === "string" ? title : null,
    body: noteBody,
    images: Array.isArray(images) ? images.filter((x) => typeof x === "string") : [],
    cover_image: typeof cover_image === "string" ? cover_image : null,
    topic: typeof topic === "string" ? topic : null,
    tags: Array.isArray(tags) ? tags.filter((x) => typeof x === "string") : [],
    visibility: ["public", "followers", "private"].includes(visibility as string) ? visibility : "public",
  };

  const { data, error } = await sb
    .from("community_notes")
    .insert(row)
    .select()
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await recordAudit({
    subjectKind: "user",
    subjectId: guard.id,
    action: "community.create_note",
    targetKind: "community_note",
    targetId: data.id,
    metadata: { topic, visibility: row.visibility },
    req,
  });

  return NextResponse.json({ note: data }, { status: 201 });
}
