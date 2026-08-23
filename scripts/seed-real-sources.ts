/**
 * Seed real Chinese OPC data sources.
 * Run: pnpm tsx scripts/seed-real-sources.ts
 */
import { createClient } from "@supabase/supabase-js";
import "./_env";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
if (!url || !key) { console.error("Missing Supabase env vars"); process.exit(1); }

const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

const SOURCES = [
  // === opcquan.com (核心数据源) ===
  { name: "opcquan.com 创业者广场", kind: "html-scrape", target_type: "product", config: { url: "https://www.opcquan.com/plaza", selectors: { container: ".plaza-user-card, .user-card, [class*=plaza]", items: { title: "h3, .name, [class*=name]", summary: ".desc, .description, p, [class*=desc]", image: "img", author: ".author, [class*=author]", url: "a" } }, maxItems: 50 }, enabled: true },
  { name: "opcquan.com 雷达", kind: "flight", target_type: "radar", config: { url: "https://www.opcquan.com/radar", notes: "RSC Flight payload — issues array of { issueNo, publishedAt, title }", dataKey: "issues", mapping: { title: "title", urlPrefix: "/radar/", urlPathField: "issueNo", published_at: "publishedAt" }, maxItems: 50 }, enabled: true },
  { name: "opcquan.com 资讯", kind: "html-scrape", target_type: "news", config: { url: "https://www.opcquan.com/news", selectors: { container: ".news-item, article, [class*=news]", items: { title: "h2, h3, .title", summary: ".summary, p", image: "img", url: "a" } }, maxItems: 30 }, enabled: true },
  { name: "opcquan.com 社区", kind: "html-scrape", target_type: "community", config: { url: "https://www.opcquan.com/communities", selectors: { container: ".community-card, [class*=community]", items: { title: "h3, .name", summary: ".desc, p", city: ".city, [class*=city]", url: "a" } }, maxItems: 30 }, enabled: true },
  { name: "opcquan.com 同城", kind: "flight", target_type: "venue", config: { url: "https://www.opcquan.com/local", notes: "Cities index — venues live on /local/<slug> sub-pages. Kept disabled until per-city flight sources are added.", dataKey: "cities", mapping: { title: "$item", urlPrefix: "/local/", urlPathField: "$item" }, maxItems: 30 }, enabled: false },

  // === RSS feeds — 中国科技/创业资讯 ===
  { name: "36氪 RSS", kind: "rss", target_type: "news", config: { url: "https://36kr.com/feed", maxItems: 20 }, enabled: true },
  { name: "少数派 RSS", kind: "rss", target_type: "tool", config: { url: "https://sspai.com/feed", maxItems: 15 }, enabled: true },
  { name: "InfoQ 中国 RSS", kind: "rss", target_type: "news", config: { url: "https://www.infoq.cn/public/v1/article/list", maxItems: 15 }, enabled: false },

  // === 创业/OPC 生态 ===
  { name: "腾讯创业频道", kind: "url-quote", target_type: "news", config: { url: "https://new.qq.com/ch/entrepreneur/" }, enabled: false },
  { name: "IT桔子事件", kind: "json-api", target_type: "event", config: { url: "https://www.itjuzi.com/api/events", dataPath: "data", maxItems: 20 }, enabled: false },

  // === 开源工具 ===
  { name: "GitHub OPC 相关项目", kind: "url-quote", target_type: "tool", config: { url: "https://github.com/topics/one-person-company" }, enabled: true },
  { name: "GitHub Solo-Founder", kind: "url-quote", target_type: "tool", config: { url: "https://github.com/topics/solo-founder" }, enabled: true },
  { name: "GitHub Indie-Hacker", kind: "url-quote", target_type: "tool", config: { url: "https://github.com/topics/indie-hacker" }, enabled: true },
  { name: "GitHub AI Agent", kind: "url-quote", target_type: "tool", config: { url: "https://github.com/topics/ai-agent" }, enabled: true },
  { name: "GitHub Micro-SaaS", kind: "url-quote", target_type: "tool", config: { url: "https://github.com/topics/micro-saas" }, enabled: true },

  // === 赛事活动 ===
  { name: "活动行创业活动", kind: "html-scrape", target_type: "event", config: { url: "https://www.huodongxing.com/search?city=%E5%85%A8%E5%9B%BD&keyword=%E5%88%9B%E4%B8%9A", selectors: { container: ".event-item, [class*=event]", items: { title: "h3, .title", date: ".time, [class*=time]", location: ".location, [class*=location]", url: "a" } }, maxItems: 20 }, enabled: false },
];

async function main() {
  console.log(`Seeding ${SOURCES.length} data sources...`);
  for (const src of SOURCES) {
    const { error } = await admin
      .from("data_sources")
      .upsert({ name: src.name, kind: src.kind, target_type: src.target_type, config: src.config, enabled: src.enabled }, { onConflict: "name" });
    if (error) console.error(`  ✗ ${src.name}: ${error.message}`);
    else console.log(`  ✓ ${src.name}`);
  }
  console.log("Done.");
}

main().catch(console.error);
