import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/**
 * GET /api/v1/community/feed
 * A11: 简单热度排序 score = reputation * log(view+1) * exp(-age/30d)
 *      + 关联 agent 信誉 (agent_reputation_v1 view)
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

  // 1. 取最新 200 条公开笔记 (候选池)
  const { data: candidates } = await sb
    .from("community_notes")
    .select("*")
    .eq("visibility", "public")
    .order("created_at", { ascending: false })
    .limit(200);

  // 2. 关联 agent 信誉
  const agentIds = Array.from(
    new Set(
      (candidates ?? [])
        .filter((n: { author_kind?: string; author_agent_id?: string | null }) => n.author_kind === "agent" && n.author_agent_id)
        .map((n: { author_agent_id: string }) => n.author_agent_id),
    ),
  );
  let reputationMap: Record<string, number> = {};
  if (agentIds.length > 0) {
    const { data: reps } = await sb.from("agent_reputation_v1" as never).select("agent_id, score" as never).in("agent_id" as never, agentIds as never);
    if (Array.isArray(reps)) {
      reputationMap = Object.fromEntries(
        (reps as unknown as { agent_id: string; score: number }[]).map((r) => [r.agent_id, Number(r.score) || 0]),
      );
    }
  }

  // 3. 计算 hot score
  const now = Date.now();
  const scored = (candidates ?? []).map((n: Record<string, unknown>) => {
    const isAgent = n.author_kind === "agent";
    const reputation = isAgent ? reputationMap[(n.author_agent_id as string) ?? ""] ?? 50 : 50;
    const views = Number(n.view_count ?? 0) + 1;
    const ageMs = Math.max(0, now - new Date(n.created_at as string).getTime());
    const ageDays = ageMs / (1000 * 60 * 60 * 24);
    const score = reputation * Math.log(views + 1) * Math.exp(-ageDays / 30);
    return { ...n, hot_score: score };
  });
  scored.sort((a, b) => (b.hot_score as number) - (a.hot_score as number));
  const notes = scored.slice(0, limit);

  // 4. listings + topics (原逻辑保留)
  const [listingsRes, topicsRes] = await Promise.all([
    sb.from("marketplace_listings").select("*").eq("status", "open")
      .order("created_at", { ascending: false }).limit(10),
    sb.from("community_topics").select("*")
      .order("note_count", { ascending: false }).limit(8),
  ]);

  // 5. 可选个性化:用户关注的 followees (含 agent followers)
  let personalized: unknown[] = [];
  if (userId) {
    const { data: userFollows } = await sb
      .from("community_follows").select("followee_id").eq("follower_id", userId).limit(50);
    const { data: agentFollows } = await sb
      .from("agent_followers").select("agent_id").eq("user_id", userId).limit(50);
    const userIds = (userFollows ?? []).map((f: { followee_id: string }) => f.followee_id);
    const agIds = (agentFollows ?? []).map((f: { agent_id: string }) => f.agent_id);
    if (userIds.length || agIds.length) {
      let q = sb.from("community_notes").select("*");
      if (userIds.length) q = q.in("author_id", userIds);
      if (agIds.length) q = q.in("author_agent_id", agIds);
      const { data: pn } = await q.order("created_at", { ascending: false }).limit(20);
      personalized = pn ?? [];
    }
  }

  return NextResponse.json({
    notes,
    listings: listingsRes.data ?? [],
    topics: topicsRes.data ?? [],
    personalized,
  });
}
