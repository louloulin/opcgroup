import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/**
 * GET /api/v1/community/feed
 * Combined feed: notes + listings (open) + hot topics.
 *
 * Query params:
 *   - user_id: optional (for personalized follow feed)
 *   - limit: 1-50 (default 30)
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const userId = url.searchParams.get("user_id");
  const limit = Math.min(50, Math.max(1, Number(url.searchParams.get("limit")) || 30));

  const sb = getAdminClient();
  if (!sb) return NextResponse.json({ error: "supabase_not_configured" }, { status: 503 });

  const [notesRes, listingsRes, topicsRes] = await Promise.all([
    sb.from("community_notes").select("*").eq("visibility", "public")
      .order("created_at", { ascending: false }).limit(limit),
    sb.from("marketplace_listings").select("*").eq("status", "open")
      .order("created_at", { ascending: false }).limit(10),
    sb.from("community_topics").select("*")
      .order("note_count", { ascending: false }).limit(8),
  ]);

  // Optional personalized: get followees → their notes
  let personalized: unknown[] = [];
  if (userId) {
    const { data: follows } = await sb
      .from("community_follows")
      .select("followee_id")
      .eq("follower_id", userId)
      .limit(50);
    if (follows && follows.length) {
      const ids = follows.map((f: { followee_id: string }) => f.followee_id);
      const { data: pn } = await sb
        .from("community_notes")
        .select("*")
        .in("author_id", ids)
        .order("created_at", { ascending: false })
        .limit(20);
      personalized = pn ?? [];
    }
  }

  return NextResponse.json({
    notes: notesRes.data ?? [],
    listings: listingsRes.data ?? [],
    topics: topicsRes.data ?? [],
    personalized,
  });
}
