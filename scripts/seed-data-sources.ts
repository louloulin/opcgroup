/**
 * Seed the `data_sources` table with opcquan.com + curated RSS feeds.
 *
 * The data_sources table drives the AI Agent orchestrator — every row is a
 * fetcher the cron job runs through `runAgent()` in `src/lib/agent/orchestrator.ts`.
 *
 * Sources covered (per user requirement: https://www.opcquan.com/plaza):
 *
 *   opcquan.com/plaza         → products   (html-scrape → Flight payload)
 *   opcquan.com/radar         → radar      (html-scrape → Flight payload)
 *   opcquan.com/news          → news       (html-scrape → Flight payload)
 *   opcquan.com/communities   → community  (html-scrape → Flight payload)
 *   opcquan.com/local         → venue      (html-scrape → Flight payload)
 *
 *   36kr.com/feed             → news       (RSS)
 *   sspai.com/feed            → tool       (RSS)
 *
 * Idempotent: select-by-name → update-or-insert. No UNIQUE constraint needed.
 *
 * Usage:  pnpm tsx scripts/seed-data-sources.ts
 * Loads:  .env.prod (REMOTE Supabase)
 */
import "./_env";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/database.types";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
if (!url || !key) {
  console.error("✗ NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not set");
  process.exit(1);
}

const admin = createClient<Database>(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// target_type values match the DB constraints we saw in 20260615000002.
type SourceKind = "rss" | "json-api" | "csv" | "html-scrape" | "url-quote" | "flight";
type TargetType = "product" | "news" | "radar" | "community" | "venue" | "tool" | "event";

interface SeedSource {
  name: string;
  kind: SourceKind;
  target_type: TargetType;
  enabled: boolean;
  config: Record<string, unknown>;
}

const SOURCES: SeedSource[] = [
  // ===== opcquan.com (primary source per user requirement) =====
  // Uses Next.js Flight payload scraper (src/lib/agent/tools/fetch-flight.ts).
  // The RSC document at each URL exposes a top-level `initial<Key>` array.
  {
    name: "opcquan 广场产品 (plaza)",
    kind: "flight",
    target_type: "product",
    enabled: true,
    config: {
      url: "https://www.opcquan.com/plaza",
      dataKey: "initialPlazaUsers",
      mapping: {
        title: "name",
        summary: "bio",
        image: "avatar",
        urlPrefix: "/u/",
        urlPathField: "username",
      },
      maxItems: 100,
      notes: "广场用户 (creators) - bio 包含自我介绍/坐标/职业标签。",
    },
  },
  {
    name: "opcquan 广场项目 (plaza-projects)",
    kind: "flight",
    target_type: "product",
    enabled: true,
    config: {
      url: "https://www.opcquan.com/plaza",
      dataKey: "initialProjects",
      mapping: {
        title: "name",
        summary: "description",
        urlPrefix: "/project/",
        urlPathField: "slug",
      },
      maxItems: 100,
      notes: "广场项目 (projects) - 用户提交的产品/服务。",
    },
  },
  {
    name: "opcquan 资讯 (news)",
    kind: "flight",
    target_type: "news",
    enabled: true,
    config: {
      url: "https://www.opcquan.com/news",
      dataKey: "initialNews",
      mapping: {
        title: "title",
        summary: "summary",
        image: "coverImage",
        author: "source",
        urlField: "url",
      },
      maxItems: 50,
      notes: "OPC 圈编辑部报告/政策分析文章。",
    },
  },
  {
    name: "opcquan 社区 (communities)",
    kind: "flight",
    target_type: "community",
    enabled: true,
    config: {
      url: "https://www.opcquan.com/communities",
      dataKey: "initialCommunities",
      mapping: {
        title: "name",
        summary: "address",
        urlPrefix: "/community/",
        urlPathField: "slug",
      },
      maxItems: 50,
      notes: "全国 OPC 实体社区列表。",
    },
  },

  // ===== RSS feeds (curated Chinese tech / OPC ecosystem) =====
  {
    name: "36氪 RSS",
    kind: "rss",
    target_type: "news",
    enabled: true,
    config: { url: "https://36kr.com/feed", maxItems: 20 },
  },
  {
    name: "少数派 RSS",
    kind: "rss",
    target_type: "tool",
    enabled: true,
    config: { url: "https://sspai.com/feed", maxItems: 15 },
  },
  {
    name: "InfoQ 中国 RSS",
    kind: "rss",
    target_type: "news",
    enabled: true,
    config: { url: "https://www.infoq.cn/feed.xml", maxItems: 15 },
  },
  {
    name: "GitHub Topics: ai-agent",
    kind: "url-quote",
    target_type: "tool",
    enabled: true,
    config: { url: "https://github.com/topics/ai-agent" },
  },
];

async function main() {
  console.log(`Syncing ${SOURCES.length} data sources…`);
  let ok = 0, fail = 0, skipped = 0;

  // Phase 1: bulk-fetch existing sources by name → map for O(1) lookup
  const { data: existing, error: listErr } = await admin
    .from("data_sources")
    .select("id,name,kind,target_type,enabled,config");
  if (listErr) {
    console.error("✗ list data_sources failed:", listErr.message);
    process.exit(1);
  }
  const byName = new Map<string, NonNullable<typeof existing>[number]>();
  for (const row of existing ?? []) byName.set(row.name, row);

  // Phase 2: insert or update per source
  for (const s of SOURCES) {
    const row = byName.get(s.name);
    if (row) {
      // Update if any field drifted (kind/target_type/enabled/config)
      const needsUpdate =
        row.kind !== s.kind ||
        row.target_type !== s.target_type ||
        row.enabled !== s.enabled ||
        JSON.stringify(row.config) !== JSON.stringify(s.config);
      if (!needsUpdate) {
        console.log(`  · ${s.name} (unchanged)`);
        skipped++;
        continue;
      }
      const { error } = await admin
        .from("data_sources")
        .update({
          kind: s.kind,
          target_type: s.target_type,
          enabled: s.enabled,
          config: s.config as never,
          updated_at: new Date().toISOString(),
        })
        .eq("id", row.id);
      if (error) {
        console.error(`  ✗ update ${s.name}: ${error.message}`);
        fail++;
        continue;
      }
      console.log(`  ↻ ${s.name} (updated)`);
      ok++;
    } else {
      const { error } = await admin.from("data_sources").insert({
        name: s.name,
        kind: s.kind,
        target_type: s.target_type,
        enabled: s.enabled,
        config: s.config as never,
      });
      if (error) {
        console.error(`  ✗ insert ${s.name}: ${error.message}`);
        fail++;
        continue;
      }
      console.log(`  + ${s.name}`);
      ok++;
    }
  }
  console.log(
    `\n${ok} changed, ${skipped} unchanged, ${fail} failed (of ${SOURCES.length})`,
  );
  if (fail > 0) process.exit(1);
  console.log("✅ data_sources ready. /api/cron/sync will pick them up.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
