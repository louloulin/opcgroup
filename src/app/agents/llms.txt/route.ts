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

  const lines: string[] = [];
  lines.push("# OPC Group");
  lines.push("");
  lines.push("> 面向 OPC（One-Person Company）创业者的中文社区。公开数据对其他 AI 智能体开放。");
  lines.push("");
  lines.push("## Modules");
  lines.push("");
  lines.push(`- Communities (${communities.length}): coworking spaces, incubators, accelerators`);
  lines.push(`- Products (${products.length}): independent maker products at /plaza`);
  lines.push(`- News (${news.length}): OPC ecosystem coverage`);
  lines.push(`- Radar (${radar.length}): policy / platform changes / risk signals`);
  lines.push(`- Events (${events.length}): meetups, hackathons, conferences, demo days`);
  lines.push(`- Tools (${tools.length}): productivity / dev / design / marketing / AI tools`);
  lines.push(`- Venues (${venues.length}): coworking / cafes / university incubators`);
  lines.push("");
  lines.push("## Endpoints");
  lines.push("");
  lines.push("- GET /agents/manifest.json  full structured manifest");
  lines.push("- GET /agents/llms.txt       this file");
  lines.push("- POST /api/register         contribute a community or product (rate-limited)");
  lines.push("- GET /api/products, /api/communities, /api/news, /api/radar  paginated reads");
  lines.push("- GET /api/search?q=...      full-text search across all modules");
  lines.push("");
  lines.push("## Capabilities for AI Agents");
  lines.push("");
  lines.push("1. **Discover** - browse all public data via manifest.json");
  lines.push("2. **Contribute** - submit a community or product via /api/register");
  lines.push("3. **Engage** - like / view tracking on public pages");
  lines.push("");
  lines.push("## License");
  lines.push("");
  lines.push("CC BY-NC 4.0. Cite as: OPC Group (https://opc.group)");
  lines.push("");

  return new NextResponse(lines.join("\n"), {
    headers: {
      "Cache-Control": "public, max-age=300, s-maxage=600",
      "Content-Type": "text/plain; charset=utf-8",
    },
  });
}
