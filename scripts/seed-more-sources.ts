import "./_env";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/database.types";

/**
 * Add more Chinese OPC-relevant data sources to the platform.
 * These cover: communities, venues, events, tools, news for Chinese indie makers.
 */
const MORE_SOURCES = [
  // Chinese indie dev / solo maker communities
  { name: "V2EX 创意区",            kind: "rss",  target_type: "product", config: { url: "https://rsshub.app/v2ex/tab/creative",     maxItems: 20 } },
  { name: "少数派 (效率工具)",       kind: "rss",  target_type: "tool",    config: { url: "https://rsshub.app/sspai/matrix",          maxItems: 15 } },
  { name: "思否 SegmentFault",      kind: "rss",  target_type: "tool",    config: { url: "https://rsshub.app/segmentfault/blogs",    maxItems: 15 } },
  { name: "掘金 前端",             kind: "rss",  target_type: "news",    config: { url: "https://rsshub.app/juejin/trending/frontend/monthly", maxItems: 15 } },
  // Open-source tools for OPC
  { name: "Gitee 推荐开源项目",      kind: "rss",  target_type: "tool",    config: { url: "https://rsshub.app/gitee/explore/recommended", maxItems: 15 } },
  // Chinese co-working / community spaces
  { name: "OPC圈 广场 (Flight)",     kind: "url-quote", target_type: "product",   config: { url: "https://www.opcquan.com/plaza",    source_key: "opcquan-products", direct: true } },
  { name: "OPC圈 社区地图 (Flight)", kind: "url-quote", target_type: "community", config: { url: "https://www.opcquan.com/communities", source_key: "opcquan-communities", direct: true } },
  { name: "OPC圈 资讯 (Flight)",     kind: "url-quote", target_type: "news",      config: { url: "https://www.opcquan.com/news",    source_key: "opcquan-news", direct: true } },
  { name: "OPC圈 同城场地 (Flight)",  kind: "url-quote", target_type: "venue",     config: { url: "https://www.opcquan.com/local",   source_key: "opcquan-venues", direct: true } },
  { name: "OPC圈 雷达 (Flight)",     kind: "url-quote", target_type: "radar",      config: { url: "https://www.opcquan.com/radar",   source_key: "opcquan-radar", direct: true } },
] as const;

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.error("✗ NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY not set");
    process.exit(1);
  }
  const admin = createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  console.log(`→ seeding ${MORE_SOURCES.length} additional data sources`);
  for (const s of MORE_SOURCES) {
    const { data: existing } = await admin
      .from("data_sources")
      .select("id,enabled")
      .eq("name", s.name)
      .maybeSingle();

    if (existing) {
      console.log(`  ○ exists  ${s.name}`);
      continue;
    }

    const { data, error } = await admin
      .from("data_sources")
      .insert({ ...s, enabled: false })
      .select("id")
      .single();
    if (error || !data) {
      console.error(`  ✗ ${s.name}: ${error?.message ?? "insert failed"}`);
      continue;
    }
    console.log(`  ✔ added   ${s.name} (${data.id.slice(0, 8)})`);
  }
  console.log("\nDone. Enable sources in /admin/sources, then pnpm agent:run <id>");
}

main().catch((e) => { console.error(e); process.exit(1); });
