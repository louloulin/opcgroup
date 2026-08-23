import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { likePattern } from "@/lib/supabase/escape";

export const dynamic = "force-dynamic";

/**
 * GET /api/v1/community/topics
 * List all topics.
 */
export async function GET(req: Request) {
  const sb = getAdminClient();
  if (!sb) return NextResponse.json({ error: "supabase_not_configured" }, { status: 503 });

  const url = new URL(req.url);
  const search = url.searchParams.get("search");
  const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit")) || 50));

  let q = sb.from("community_topics").select("*").order("note_count", { ascending: false }).limit(limit);
  if (search) {
    const pattern = likePattern(search, "contains");
    q = q.or(`name.ilike.${pattern},slug.ilike.${pattern}`);
  }

  const { data, error } = await q;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ topics: data ?? [] });
}

/**
 * POST /api/v1/community/topics
 * Create a new topic (admin/system only for MVP).
 */
export async function POST(req: Request) {
  const sb = getAdminClient();
  if (!sb) return NextResponse.json({ error: "supabase_not_configured" }, { status: 503 });

  let body: Record<string, unknown>;
  try { body = await req.json(); }
  catch { return NextResponse.json({ error: "invalid_json" }, { status: 400 }); }

  const { slug, name, description, cover_image } = body;
  if (!slug || !name) {
    return NextResponse.json({ error: "slug + name required" }, { status: 400 });
  }

  const { data, error } = await sb
    .from("community_topics")
    .insert({
      slug,
      name,
      description: typeof description === "string" ? description : null,
      cover_image: typeof cover_image === "string" ? cover_image : null,
    })
    .select()
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ topic: data }, { status: 201 });
}
