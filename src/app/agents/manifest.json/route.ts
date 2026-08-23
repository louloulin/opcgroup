import { NextResponse } from "next/server";
import { getCommunitiesSafe, getProductsSafe, getNewsSafe, safeEvents, safeTools, safeVenues, getAllRadarIssuesSafe } from "@/lib/supabase/data-service";

export const dynamic = "force-dynamic";

export async function GET() {
  const [communities, products, news, radar, events, tools, venues] = await Promise.all([
    getCommunitiesSafe(),
    getProductsSafe(),
    getNewsSafe(),
    getAllRadarIssuesSafe(),
    safeEvents(),
    safeTools(),
    safeVenues(),
  ]);

  const manifest = {
    name: "OPC Group",
    version: "0.1.0",
    description: "面向 OPC（One-Person Company）创业者的中文社区。公开数据对其他 AI 智能体开放。",
    homepage: "https://opc.group",
    license: "CC BY-NC 4.0",
    generated_at: new Date().toISOString(),
    modules: {
      communities: { count: communities.length, items: communities.slice(0, 50) },
      products: { count: products.length, items: products.slice(0, 50) },
      news: { count: news.length, items: news.slice(0, 50) },
      radar: { count: radar.length, items: radar.slice(0, 30) },
      events: { count: events.length, items: events.slice(0, 50) },
      tools: { count: tools.length, items: tools.slice(0, 50) },
      venues: { count: venues.length, items: venues.slice(0, 50) },
    },
    capabilities: {
      discover: ["GET /agents/manifest.json", "GET /agents/llms.txt"],
      contribute: ["POST /api/register (rate-limited)"],
      engage: ["GET /api/products?like=true", "POST /api/view"],
    },
  };

  return NextResponse.json(manifest, {
    headers: {
      "Cache-Control": "public, max-age=300, s-maxage=600",
      "Content-Type": "application/json; charset=utf-8",
    },
  });
}
