import "./_env";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/database.types";

/**
 * Seed the data_sources table with a few PUBLIC RSS feeds as a demo.
 * None of these are scraped from copyrighted third-party sites.
 *
 *   - Hacker News (frontpage) → product
 *   - Lobsters                → news
 *   - Indie Hackers           → product
 */
const SOURCES = [
  // English/global indie hacker feeds → product
  { name: "Hacker News Frontpage",   kind: "rss", target_type: "product", config: { url: "https://hnrss.org/frontpage",          maxItems: 15 } },
  { name: "Indie Hackers",           kind: "rss", target_type: "product", config: { url: "https://www.indiehackers.com/feed.xml", maxItems: 10 } },
  { name: "Product Hunt (official)", kind: "rss", target_type: "product", config: { url: "https://www.producthunt.com/feed",      maxItems: 15 } },
  // Tech news (open / public)
  { name: "Lobsters",                kind: "rss", target_type: "news",    config: { url: "https://lobste.rs/rss",                maxItems: 15 } },
  { name: "GitHub Engineering",      kind: "rss", target_type: "news",    config: { url: "https://github.blog/engineering/feed/", maxItems: 10 } },
  // Open-source dev tools / devops
  { name: "Open Source Weekly",      kind: "rss", target_type: "tool",    config: { url: "https://opensourceweekly.io/rss",      maxItems: 15 } },
  // Chinese open-source / maker feeds (public, CC-friendly)
  { name: "HelloGitHub (开源项目)",   kind: "rss", target_type: "tool",    config: { url: "https://hellogithub.com/rss",          maxItems: 15 } },
  { name: "36氪 早报 (RSSHub mirror)", kind: "rss", target_type: "news",  config: { url: "https://rsshub.app/36kr/news-flash",    maxItems: 15 } },
  { name: "阮一峰的网络日志",        kind: "rss", target_type: "news",    config: { url: "https://www.ruanyifeng.com/blog/atom.xml", maxItems: 10 } },
  // Events / community meetups
  { name: "Meetup OPC / Indie (RSSHub)", kind: "rss", target_type: "event", config: { url: "https://rsshub.app/meetup/groups/opc", maxItems: 10 } },
  // Top Chinese startup / tech / OSS sources (RSSHub public mirrors)
  { name: "虎嗅 (RSSHub)",                kind: "rss", target_type: "news",   config: { url: "https://rsshub.app/huxiu/channel",     maxItems: 15 } },
  { name: "少数派 (RSSHub)",              kind: "rss", target_type: "tool",   config: { url: "https://rsshub.app/sspai/index",       maxItems: 15 } },
  { name: "机器之心 (RSSHub)",            kind: "rss", target_type: "news",   config: { url: "https://rsshub.app/jiqizhixin",        maxItems: 15 } },
  { name: "创业邦 (RSSHub)",              kind: "rss", target_type: "news",   config: { url: "https://rsshub.app/cyzone",            maxItems: 15 } },
  { name: "IT 桔子 (RSSHub)",             kind: "rss", target_type: "news",   config: { url: "https://rsshub.app/itjuzi/invest",     maxItems: 15 } },
  { name: "36kr 一级市场 (RSSHub)",       kind: "rss", target_type: "news",   config: { url: "https://rsshub.app/36kr/information/ai", maxItems: 10 } },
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

  const { data: firstAdmin } = await admin.from("users").select("id").eq("role", "admin").order("created_at").limit(1).maybeSingle();

  console.log(`→ seeding ${SOURCES.length} data sources`);
  for (const s of SOURCES) {
    const { data: existing } = await admin
      .from("data_sources")
      .select("id,enabled")
      .eq("name", s.name)
      .maybeSingle();

    let row: { id: string; enabled: boolean };
    if (existing) {
      row = existing;
    } else {
      const { data, error } = await admin
        .from("data_sources")
        .insert({ ...s, created_by: firstAdmin?.id ?? null, enabled: false })
        .select("id,enabled")
        .single();
      if (error || !data) {
        console.error(`  ✗ ${s.name}: ${error?.message ?? "insert failed"}`);
        continue;
      }
      row = data;
    }
    console.log(`  ${row.enabled ? "✔ enabled" : "○ disabled"}  ${s.name} (${row.id.slice(0, 8)})`);
  }

  console.log("\nNext:");
  console.log("  pnpm agent:status                    # list all sources");
  console.log("  # enable a source in /admin/sources");
  console.log("  pnpm agent:run <sourceId>            # fetch + extract + queue for review");
  console.log("  open /admin/review and approve");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
