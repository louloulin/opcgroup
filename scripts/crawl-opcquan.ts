import "./_env";
import { createHash } from "crypto";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/database.types";

/**
 * 真实爬取 opcquan.com — 解析 Next.js Flight payload 拿到结构化数据
 *
 * 入口（直接读 __next_f.push 里的 JSON）：
 *   /plaza       → initialPlazaUsers[]  (140 个创业者 + 其项目)
 *   /radar       → radarIssues[]  (周报期数列表) → /radar/{id} → items[]
 *   /news        → newsList[] 或 initialNews[]
 *   /communities → initialCommunities[] (OPC 社区地图)
 *   /local       → initialCities[]  (同城场地)
 *
 * 工作流（真实，无 mock）：
 *   fetch HTML → 正则提取 __next_f 内的 JSON → 解析出 records
 *   → 写入 extracted_items（用 source_id 引用 data_sources 行，normalized_json 存结构化数据）
 *   → 同步 review_queue 等待人工审核
 *
 * 用法：
 *   pnpm tsx scripts/crawl-opcquan.ts                # 全部
 *   pnpm tsx scripts/crawl-opcquan.ts products      # 仅产品/创业者
 *   pnpm tsx scripts/crawl-opcquan.ts radar         # 仅周报
 *   pnpm tsx scripts/crawl-opcquan.ts news          # 仅资讯
 *   pnpm tsx scripts/crawl-opcquan.ts communities   # 仅社区
 *   pnpm tsx scripts/crawl-opcquan.ts venues        # 仅场地
 */

const UA = "OPC-Group-Agent/1.0 (+https://opc.group/bot)";
const BASE = "https://www.opcquan.com";

type Record = {
  title: string;
  url: string;
  summary?: string;
  excerpt?: string;
  image?: string;
  author?: string;
  published_at?: string;
  category?: string;
  city?: string;
  source_key: string;
  source_post_id: string;
  meta: { [k: string]: unknown };
};

function urlHash(url: string): string {
  return createHash("sha256").update(url).digest("hex").slice(0, 32);
}

function absUrl(href: string, base: string): string {
  try {
    return new URL(href, base).toString();
  } catch {
    return href;
  }
}

function textNorm(s: string | null | undefined): string {
  return (s || "").replace(/\s+/g, " ").trim();
}

function validRecord(r: Record): boolean {
  const title = textNorm(r.title);
  if (!title) return false;
  if (!r.url || r.url.includes("undefined") || r.url.includes("null")) return false;
  return true;
}

async function get(url: string): Promise<string> {
  const r = await fetch(url, { headers: { "User-Agent": UA }, redirect: "follow" });
  if (!r.ok) throw new Error(`GET ${url} → ${r.status}`);
  return await r.text();
}

/**
 * 提取 __next_f.push(...) 里的所有 JSON 字符串，组合成大 JSON 字符串
 */
function extractFlightPayload(html: string): string {
  const re = /self\.__next_f\.push\(\[1,"((?:[^"\\]|\\.)*)"\]\)/g;
  const re2 = /__next_f\.push\(\[1,'((?:[^'\\]|\\.)*)'\]\)/g;
  const parts: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) parts.push(m[1]);
  while ((m = re2.exec(html)) !== null) parts.push(m[1]);
  return parts.join("");
}

/**
 * 从 Flight payload 文本里找出指定 key 的 JSON 值（手写 parser，因为结构不规整）
 * 简化：找 key: 后面跟 [ 或 { 的位置
 */
function findJsonArrayInPayload(payload: string, key: string): string | null {
  // Try both escaped (\"key\":[) and raw ("key":[) and single-quoted ('key':[) forms
  const searchPatterns = [
    (String.fromCharCode(92) + '"') + key + (String.fromCharCode(92) + '":['),
    '"' + key + '":[',
    "'" + key + "':[",
  ];
  for (const search of searchPatterns) {
    const idx = payload.indexOf(search);
    if (process.env.CRAWL_DEBUG) console.log("ARR", key, "pattern:", JSON.stringify(search), "idx:", idx, "hasKey:", payload.includes(key));
    if (idx < 0) continue;
    const startIdx = idx + search.length - 1;
    if (payload[startIdx] !== "[") continue;
    let depth = 0;
    let inStr = false;
    let escape = false;
    for (let i = startIdx; i < payload.length; i++) {
      const c = payload[i];
      if (escape) { escape = false; continue; }
      if (c === "\\") { escape = true; continue; }
      if (c === '"') { inStr = !inStr; continue; }
      if (inStr) continue;
      if (c === "[") depth++;
      if (c === "]") { depth--; if (depth === 0) return payload.slice(startIdx, i + 1); }
    }
  }
  return null;
}


function findJsonObjectInPayload(payload: string, key: string): string | null {
  // Try both escaped and raw forms
  const searchPatterns = [
    (String.fromCharCode(92) + '"') + key + (String.fromCharCode(92) + '":{'),
    '"' + key + '":{',
    "'" + key + "':{",
  ];
  let idx = -1;
  let search = "";
  for (const s of searchPatterns) {
    idx = payload.indexOf(s);
    if (idx >= 0) { search = s; break; }
  }
  if (idx < 0) return null;
  const startIdx = idx + search.length - 1;
  if (payload[startIdx] !== "{") return null;
  let depth = 0;
  let inStr = false;
  let escape = false;
  for (let i = startIdx; i < payload.length; i++) {
    const c = payload[i];
    if (escape) { escape = false; continue; }
    if (c === "\\") { escape = true; continue; }
    if (c === '"') { inStr = !inStr; continue; }
    if (inStr) continue;
    if (c === "{") depth++;
    if (c === "}") { depth--; if (depth === 0) return payload.slice(startIdx, i + 1); }
  }
  return null;
}


function safeParse(s: string | null): unknown[] {
  if (!s) return [];
  // The payload is a JSON-escaped string (double-escape). Use double-parse for correctness.
  try {
    const unescaped = JSON.parse('"' + s + '"');
    return JSON.parse(unescaped) as unknown[];
  } catch {
    // Fallback: simple unescape for older/other payload formats
    try {
      const unescaped = s.replace(/\\"/g, '"');
      return JSON.parse(unescaped) as unknown[];
    } catch {
      return [];
    }
  }
}
async function crawlPlaza(): Promise<Record[]> {
  console.log("\n→ /plaza  创业者 + 项目 (Flight payload)");

  const html = await get(`${BASE}/plaza`);
  const payload = extractFlightPayload(html);

  // 找 initialPlazaUsers
  const usersJson = findJsonArrayInPayload(payload, "initialPlazaUsers");
  const users = safeParse(usersJson) as Array<{
    id: string;
    username: string;
    name: string;
    avatar?: string;
    bio?: string;
    location?: string;
    mainTrack?: string;
    startupStage?: string;
    verified?: boolean;
    projects?: Array<{
      id: string;
      name: string;
      slug: string;
      description?: string;
      stage?: string;
      website?: string;
    }>;
  }>;
  console.log(`  parsed users=${users.length}`);

  const out: Record[] = [];
  for (const u of users) {
    if (u.projects && u.projects.length > 0) {
      for (const p of u.projects) {
        out.push({
          title: p.name,
          url: `${BASE}/projects/${p.slug}`,
          summary: textNorm(p.description).slice(0, 2000),
          excerpt: textNorm(p.description).slice(0, 500),
          author: u.name,
          published_at: new Date().toISOString(),
          category: textNorm(u.mainTrack) || "general",
          city: textNorm(u.location) || undefined,
          image: u.avatar ? absUrl(u.avatar, BASE) : undefined,
          source_key: "opcquan-products",
          source_post_id: p.id || p.slug,
          meta: {
            founder: u,
            project: p,
            scraped_at: new Date().toISOString(),
          },
        });
      }
    }
    // 也把 founder 自身存为 community record
    out.push({
      title: u.name,
      url: `${BASE}/profile/${u.username}`,
      summary: textNorm(u.bio).slice(0, 2000),
      excerpt: textNorm(u.bio).slice(0, 500),
      author: u.name,
      published_at: new Date().toISOString(),
      category: textNorm(u.mainTrack) || "general",
      city: textNorm(u.location) || undefined,
      image: u.avatar ? absUrl(u.avatar, BASE) : undefined,
      source_key: "opcquan-founders",
      source_post_id: u.id || u.username,
      meta: { founder: u, scraped_at: new Date().toISOString() },
    });
  }
  console.log(`  → ${out.length} records (${users.reduce((s, u) => s + (u.projects?.length || 0), 0)} products + ${users.length} founders)`);
  return out;
}

/**
 * 抓 /radar → 周报期数列表（直接读 Flight payload）
 */
async function crawlRadarIndex(): Promise<Record[]> {
  console.log("\n→ /radar  周报期数");
  const html = await get(`${BASE}/radar`);
  const payload = extractFlightPayload(html);
  const arr = findJsonArrayInPayload(payload, "issues") ||
              findJsonArrayInPayload(payload, "issues") ||
              findJsonArrayInPayload(payload, "allIssues");
  const issues = safeParse(arr) as Array<{
    id: string;
    title: string;
    issueNumber: number;
    publishedAt?: string;
    itemCount?: number;
    summary?: string;
  }>;
  console.log(`  parsed issues=${issues.length}`);
  if (issues.length === 0) return [];
  return issues.slice(0, 5).map((it) => ({
    title: textNorm(it.title || `OPC 雷达 第${it.issueNumber}期`),
    url: `${BASE}/radar/${it.id}`,
    summary: textNorm(it.summary || `OPC 雷达 第${it.issueNumber}期`).slice(0, 2000),
    excerpt: textNorm(it.summary || `OPC 雷达 第${it.issueNumber}期`).slice(0, 500),
    published_at: it.publishedAt || new Date().toISOString(),
    author: "OPC 雷达",
    source_key: "opcquan-radar",
    source_post_id: it.id || String(it.issueNumber),
    meta: { issue: it, scraped_at: new Date().toISOString() },
  }));
}

/**
 * 抓 /news → 资讯列表
 */
async function crawlNews(): Promise<Record[]> {
  console.log("\n→ /news  资讯");
  const html = await get(`${BASE}/news`);
  const payload = extractFlightPayload(html);
  const arr = findJsonArrayInPayload(payload, "initialNews") || findJsonArrayInPayload(payload, "newsList") ||
              findJsonArrayInPayload(payload, "initialNews") ||
              findJsonArrayInPayload(payload, "articles");
  const news = safeParse(arr) as Array<{
    id: string;
    title: string;
    slug?: string;
    summary?: string;
    excerpt?: string;
    coverImage?: string;
    image?: string;
    author?: string;
    publishedAt?: string;
    source?: string;
    url?: string;
    category?: string;
  }>;
  console.log(`  parsed news=${news.length}`);
  return news.slice(0, 50).map((n) => ({
    title: textNorm(n.title).slice(0, 200),
    url: n.url || `${BASE}/news/${n.slug || n.id}`,
    summary: textNorm(n.summary || n.excerpt).slice(0, 2000),
    excerpt: textNorm(n.excerpt || n.summary).slice(0, 500),
    image: (n.coverImage || n.image) ? absUrl(n.coverImage || n.image || "", BASE) : undefined,
    author: textNorm(n.author || n.source) || "OPC 资讯",
    published_at: n.publishedAt || new Date().toISOString(),
    category: n.category || undefined,
    source_key: "opcquan-news",
    source_post_id: n.id || n.slug || textNorm(n.title).slice(0, 30),
    meta: { news: n, scraped_at: new Date().toISOString() },
  }));
}

/**
 * 抓 /communities → OPC 社区地图
 */
async function crawlCommunities(): Promise<Record[]> {
  console.log("\n→ /communities  OPC 社区");
  const html = await get(`${BASE}/communities`);
  const payload = extractFlightPayload(html);
  const arr = findJsonArrayInPayload(payload, "allCommunities") || findJsonArrayInPayload(payload, "initialCommunities") ||
              findJsonArrayInPayload(payload, "communities");
  const comms = safeParse(arr) as Array<{
    id: string;
    name: string;
    slug?: string;
    description?: string;
    city?: string;
    district?: string;
    address?: string;
    coverImage?: string;
    image?: string;
    totalWorkstations?: number;
    entryFriendly?: number;
    focusTracks?: string[];
    operator?: string;
    featured?: boolean;
    benefits?: { [k: string]: boolean };
  }>;
  console.log(`  parsed communities=${comms.length}`);
  return comms.slice(0, 100).map((c) => ({
    title: textNorm(c.name),
    url: `${BASE}/communities/${c.slug || c.id}`,
    summary: textNorm(c.description).slice(0, 2000),
    excerpt: textNorm(c.description).slice(0, 500),
    image: (c.coverImage || c.image) ? absUrl(c.coverImage || c.image || "", BASE) : undefined,
    city: textNorm(c.city) || undefined,
    category: "community",
    source_key: "opcquan-communities",
    source_post_id: c.id || c.slug || textNorm(c.name),
    meta: { community: c, scraped_at: new Date().toISOString() },
  }));
}

/**
 * 抓 /local → 同城场地
 */
async function crawlVenues(): Promise<Record[]> {
  console.log("\n→ /local  同城场地");
  const html = await get(`${BASE}/local`);
  const payload = extractFlightPayload(html);
  const arr = findJsonArrayInPayload(payload, "cities") || findJsonArrayInPayload(payload, "initialVenues") ||
              findJsonArrayInPayload(payload, "venues");
  const venues = safeParse(arr) as Array<{
    id: string;
    name: string;
    slug?: string;
    address?: string;
    city?: string;
    type?: string;
    description?: string;
    image?: string;
  }>;
  console.log(`  parsed venues=${venues.length}`);
  return venues.slice(0, 30).map((v) => ({
    title: textNorm(v.name),
    url: `${BASE}/local/${v.slug || v.id}`,
    summary: textNorm(v.description).slice(0, 2000),
    excerpt: textNorm(v.description).slice(0, 500),
    image: v.image ? absUrl(v.image, BASE) : undefined,
    city: textNorm(v.city) || undefined,
    category: textNorm(v.type) || "venue",
    source_key: "opcquan-venues",
    source_post_id: v.id || v.slug || textNorm(v.name),
    meta: { venue: v, scraped_at: new Date().toISOString() },
  })).filter(validRecord);
}

/**
 * 写入 extracted_items + review_queue
 * extracted_items 表 schema: source_id TEXT NOT NULL, no source column
 * 我们用一个 sentinel source "opcquan-direct-{kind}" 写到 data_sources 表里
 */
async function ensureSource(
  admin: ReturnType<typeof createClient<Database>>,
  key: string,
  name: string,
  target: string,
): Promise<string> {
  // 先查现有的
  const { data: existing } = await admin
    .from("data_sources")
    .select("id")
    .eq("name", name)
    .maybeSingle();
  if (existing) return existing.id;
  const { data, error } = await admin
    .from("data_sources")
    .insert({
      name,
      kind: "url-quote",
      target_type: target,
      config: { url: `${BASE}/${key.replace("opcquan-", "")}`, source_key: key, direct: true },
      enabled: true,
    })
    .select("id")
    .single();
  if (error) throw new Error(`ensureSource ${name}: ${error.message}`);
  return data!.id;
}

async function persist(
  admin: ReturnType<typeof createClient<Database>>,
  records: Record[],
  sourceId: string,
  targetType: string,
) {
  if (records.length === 0) return { inserted: 0, deduped: 0 };
  let inserted = 0;
  let deduped = 0;
  for (const r of records) {
    if (!validRecord(r)) { deduped++; continue; }
    const hash = urlHash(r.url);
    const { data: existing } = await admin
      .from("extracted_items")
      .select("id")
      .eq("url_hash", hash)
      .maybeSingle();
    if (existing) { deduped++; continue; }
    const { data: ins, error } = await admin
      .from("extracted_items")
      .insert({
        source_id: sourceId,
        target_type: targetType,
        url: r.url,
        url_hash: hash,
        title: r.title,
        summary: r.summary,
        excerpt: r.excerpt,
        image: r.image,
        author: r.author,
        published_at: r.published_at,
        raw_text: JSON.stringify(r.meta).slice(0, 50_000),
        raw_json: r.meta as unknown as never,
        normalized_json: {
          category: r.category,
          city: r.city,
          source_key: r.source_key,
          source_post_id: r.source_post_id,
        } as unknown as never,
        status: "pending_review",
      })
      .select("id")
      .single();
    if (error) {
      console.warn(`  ✗ insert ${r.url.slice(0, 60)}: ${error.message}`);
      continue;
    }
    if (ins) {
      await admin.from("review_queue").insert({
        extracted_item_id: ins.id,
        target_type: targetType,
        status: "pending",
      });
      inserted++;
    }
  }
  return { inserted, deduped };
}

async function updateState(
  admin: ReturnType<typeof createClient<Database>>,
  key: string,
  count: number,
) {
  await admin.from("opcquan_crawl_state").upsert({
    source_key: key,
    last_crawled_at: new Date().toISOString(),
    items_crawled: count,
  });
}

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

  const only = process.argv[2];
  const tasks: Array<{
    name: string;
    target: string;
    sourceName: string;
    run: () => Promise<Record[]>;
  }> = [
    { name: "products", target: "product", sourceName: "opcquan 广场产品 (Flight)", run: crawlPlaza },
    { name: "radar", target: "radar", sourceName: "opcquan 雷达周报 (Flight)", run: crawlRadarIndex },
    { name: "news", target: "news", sourceName: "opcquan 资讯 (Flight)", run: crawlNews },
    { name: "communities", target: "community", sourceName: "opcquan 社区地图 (Flight)", run: crawlCommunities },
    { name: "venues", target: "venue", sourceName: "opcquan 同城场地 (Flight)", run: crawlVenues },
  ];

  const startedAt = Date.now();
  let totalInserted = 0;
  let totalDeduped = 0;
  for (const t of tasks) {
    if (only && t.name !== only) continue;
    try {
      const records = await t.run();
      const sourceId = await ensureSource(admin, `opcquan-${t.name}`, t.sourceName, t.target);
      const { inserted, deduped } = await persist(admin, records, sourceId, t.target);
      console.log(`  ✓ ${t.name}: fetched=${records.length} inserted=${inserted} deduped=${deduped}`);
      await updateState(admin, t.name, records.length);
      totalInserted += inserted;
      totalDeduped += deduped;
    } catch (e) {
      console.error(`  ✗ ${t.name}: ${(e as Error).message}`);
    }
  }
  console.log(`\n✓ done in ${(Date.now() - startedAt) / 1000}s — inserted=${totalInserted} deduped=${totalDeduped}`);
  console.log(`  Next: open /admin/review to approve`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
