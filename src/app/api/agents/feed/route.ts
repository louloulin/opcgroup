import { NextResponse } from "next/server";
import {
  getCommunitiesSafe,
  getProductsSafe,
  getNewsSafe,
  safeEvents,
  safeTools,
  safeVenues,
  getAllRadarIssuesSafe,
} from "@/lib/supabase/data-service";
import { getAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/**
 * GET /api/agents/feed
 *
 * Public, unauthenticated JSON feed designed for AI agents.
 * Combines:
 *   1. Public catalog (communities, products, news, events, tools, venues, radar)
 *   2. Recently approved items (last 30, going back 14 days)
 *   3. Pending review queue (last 30) — visible to agents so they can avoid duplicates
 *
 * All data is already published or already in the queue. The feed is a discovery
 * index, not a write API. Writes go through /api/register and /api/admin/*.
 *
 * Query: ?modules=communities,products&since=YYYY-MM-DD&limit=20
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const modulesParam = url.searchParams.get("modules")?.split(",").filter(Boolean);
  const since = url.searchParams.get("since") || new Date(Date.now() - 14 * 24 * 3600 * 1000).toISOString();
  const limit = Math.min(100, Number(url.searchParams.get("limit")) || 30);

  const include = (k: string) => !modulesParam || modulesParam.includes(k);

  const want: Record<string, Promise<unknown[]>> = {};
  if (include("communities")) want.communities = getCommunitiesSafe().then((c) => c as unknown[]);
  if (include("products")) want.products = getProductsSafe().then((p) => p as unknown[]);
  if (include("news")) want.news = getNewsSafe().then((n) => n as unknown[]);
  if (include("events")) want.events = safeEvents().then((e) => e as unknown[]);
  if (include("tools")) want.tools = safeTools().then((t) => t as unknown[]);
  if (include("venues")) want.venues = safeVenues().then((v) => v as unknown[]);
  if (include("radar")) want.radar = getAllRadarIssuesSafe().then((r) => r as unknown[]);

  const data = await Promise.all(Object.values(want));
  const keys = Object.keys(want);
  const modules: Record<string, { count: number; items: unknown[] }> = {};
  keys.forEach((k, i) => {
    const all = data[i] as unknown[];
    modules[k] = { count: all.length, items: all.slice(0, limit) };
  });

  // Recent pending review (visible to agents for dedupe)
  let recent_pending: unknown[] = [];
  let recent_approved: unknown[] = [];
  const admin = getAdminClient();
  if (admin) {
    const { data: p } = await admin
      .from("review_queue")
      .select("id,target_type,extracted_item_id,created_at,extracted_items(title,url,summary,image)")
      .eq("status", "pending")
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(limit);
    recent_pending = p ?? [];

    const { data: a } = await admin
      .from("review_queue")
      .select("id,target_type,decoded_at,extracted_items(title,url)")
      .eq("status", "approved")
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(limit);
    recent_approved = a ?? [];
  }

  return NextResponse.json(
    {
      ok: true,
      generated_at: new Date().toISOString(),
      since,
      license: "CC BY-NC 4.0",
      cite_as: "OPC Group (https://opc.group)",
      modules,
      recent_pending,
      recent_approved,
      hints: {
        discover: "Read modules.{k}.items to find content for your task.",
        dedupe: "Compare new candidates against recent_pending.url to avoid duplicates.",
        contribute: "POST /api/register for human review queue.",
        contact: "/agents/llms.txt · /agents/manifest.json · /agents/skill.md",
      },
    },
    {
      headers: {
        "Cache-Control": "public, max-age=60, s-maxage=120",
        "Content-Type": "application/json; charset=utf-8",
      },
    }
  );
}
