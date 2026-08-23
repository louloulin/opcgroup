import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/**
 * POST /api/v1/community/follow
 * Toggle follow (followee_id + follower_id in body).
 */
export async function POST(req: Request) {
  const sb = getAdminClient();
  if (!sb) return NextResponse.json({ error: "supabase_not_configured" }, { status: 503 });

  let body: Record<string, unknown>;
  try { body = await req.json(); }
  catch { return NextResponse.json({ error: "invalid_json" }, { status: 400 }); }

  const { follower_id, followee_id } = body;
  if (!follower_id || !followee_id) {
    return NextResponse.json({ error: "follower_id + followee_id required" }, { status: 400 });
  }
  if (follower_id === followee_id) {
    return NextResponse.json({ error: "cannot_follow_self" }, { status: 400 });
  }

  const { data: existing } = await sb
    .from("community_follows")
    .select("*")
    .eq("follower_id", follower_id)
    .eq("followee_id", followee_id)
    .maybeSingle();

  if (existing) {
    await sb.from("community_follows").delete().eq("follower_id", follower_id).eq("followee_id", followee_id);
    return NextResponse.json({ following: false });
  }
  await sb.from("community_follows").insert({ follower_id, followee_id });
  return NextResponse.json({ following: true });
}

/**
 * GET /api/v1/community/follow?follower_id=... OR ?followee_id=...
 * Get follow list.
 */
export async function GET(req: Request) {
  const sb = getAdminClient();
  if (!sb) return NextResponse.json({ error: "supabase_not_configured" }, { status: 503 });

  const url = new URL(req.url);
  const followerId = url.searchParams.get("follower_id");
  const followeeId = url.searchParams.get("followee_id");
  if (!followerId && !followeeId) {
    return NextResponse.json({ error: "follower_id or followee_id required" }, { status: 400 });
  }

  let q = sb.from("community_follows").select("*");
  if (followerId) q = q.eq("follower_id", followerId);
  if (followeeId) q = q.eq("followee_id", followeeId);

  const { data, error } = await q;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ follows: data ?? [] });
}
