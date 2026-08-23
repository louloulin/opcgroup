import { NextRequest, NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * POST /api/crawl
 *
 * Triggers a crawl of opcquan.com data. Accepts optional JSON body:
 *   { pages?: string[] }  — which pages to crawl (default: all)
 *     Available: "products", "radar", "news", "communities", "venues"
 *
 * This runs the crawl in-process using fetch + Supabase admin client.
 * The crawl extracts structured data from opcquan.com's Next.js Flight
 * payload and writes to extracted_items + review_queue.
 *
 * Security: requires a valid service role key in Authorization header,
 * or a cron secret in x-cron-secret header.
 */
export async function POST(req: NextRequest) {
  // Auth check
  const authHeader = req.headers.get("authorization");
  const cronSecret = req.headers.get("x-cron-secret");
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (cronSecret && cronSecret === process.env.CRON_SECRET) {
    // Cron job auth
  } else if (authHeader === `Bearer ${serviceRoleKey}`) {
    // Service role auth
  } else {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({})) as { pages?: string[] };
  const requestedPages = body.pages || ["products", "radar", "news", "communities", "venues", "events", "tools", "reports", "weekly-signal", "city-ambassadors", "policies", "demands"];

  const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const apiKey = serviceRoleKey;
  if (!baseUrl || !apiKey) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }

  try {
    // Run crawl by invoking the crawl script via the orchestrator
    const results: Record<string, { fetched: number; inserted: number; error?: string }> = {};

    for (const page of requestedPages) {
      try {
        const result = await crawlOpcquanPage(page, baseUrl, apiKey);
        results[page] = result;
      } catch (e) {
        results[page] = { fetched: 0, inserted: 0, error: (e as Error).message };
      }
    }

    return NextResponse.json({ ok: true, results });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "unknown" },
      { status: 500 }
    );
  }
}

/**
 * GET /api/crawl — returns crawl status
 */
export async function GET() {
  const admin = getAdminClient();
  if (!admin) return NextResponse.json({ error: "service_role_missing" }, { status: 503 });

  const { data: state } = await admin
    .from("opcquan_crawl_state")
    .select("*")
    .order("last_crawled_at", { ascending: false });

  const { data: pendingCount } = await admin
    .from("review_queue")
    .select("id", { count: "exact", head: true })
    .eq("status", "pending");

  return NextResponse.json({
    crawl_state: state || [],
    pending_review: pendingCount?.length ?? 0,
  });
}

// --- Crawl implementation ---

import { createHash } from "crypto";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

const UA = "OPC-Group-Agent/1.0 (+https://opc.group/bot)";
const OPC_BASE = "https://www.opcquan.com";

function extractFlightPayload(html: string): string {
  const re = /self\.__next_f\.push\(\[1,"((?:[^"\\]|\\.)*)"\]\)/g;
  const re2 = /__next_f\.push\(\[1,'((?:[^'\\]|\\.)*)'\]\)/g;
  const parts: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) parts.push(m[1]);
  while ((m = re2.exec(html)) !== null) parts.push(m[1]);
  return parts.join("");
}

function findJsonArrayInPayload(payload: string, key: string): string | null {
  const searchPatterns = [
    (String.fromCharCode(92) + '"') + key + (String.fromCharCode(92) + '":['),
    '"' + key + '":[',
    "'" + key + "':[",
  ];
  for (const search of searchPatterns) {
    const idx = payload.indexOf(search);
    if (idx < 0) continue;
    const startIdx = idx + search.length - 1;
    if (payload[startIdx] !== "[") continue;
    let depth = 0, inStr = false, escape = false;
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

function safeParse(s: string | null): unknown[] {
  if (!s) return [];
  try {
    const unescaped = JSON.parse('"' + s + '"');
    return JSON.parse(unescaped) as unknown[];
  } catch {
    try {
      const unescaped = s.replace(/\\"/g, '"');
      return JSON.parse(unescaped) as unknown[];
    } catch { return []; }
  }
}

function textNorm(s: string | null | undefined): string {
  return (s || "").replace(/\s+/g, " ").trim();
}

function absUrl(href: string, base: string): string {
  try { return new URL(href, base).toString(); } catch { return href; }
}

async function crawlOpcquanPage(page: string, supabaseUrl: string, supabaseKey: string) {
  const admin = createClient<Database>(supabaseUrl, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const pageMap: Record<string, { url: string; dataKey: string; targetType: string; sourceName: string; sourceKey: string; transform: (data: unknown[]) => Array<{ title: string; url: string; summary?: string; excerpt?: string; image?: string; author?: string; published_at?: string; category?: string; city?: string; source_key: string; source_post_id: string; meta: Record<string, unknown> }> }> = {
    products: {
      url: `${OPC_BASE}/plaza`,
      dataKey: "initialPlazaUsers",
      targetType: "product",
      sourceName: "opcquan 广场产品 (Flight)",
      sourceKey: "opcquan-products",
      transform: (users) => {
        const records: Array<{ title: string; url: string; summary?: string; excerpt?: string; image?: string; author?: string; published_at?: string; category?: string; city?: string; source_key: string; source_post_id: string; meta: Record<string, unknown> }> = [];
        for (const u of users as Array<Record<string, unknown>>) {
          records.push({
            title: textNorm(u.name as string).slice(0, 200),
            url: `${OPC_BASE}/plaza/${u.username || u.id}`,
            summary: textNorm(u.bio as string).slice(0, 2000),
            excerpt: textNorm(u.bio as string).slice(0, 500),
            author: textNorm(u.name as string),
            category: "founder",
            source_key: "opcquan-products",
            source_post_id: String(u.id),
            meta: { user: u, scraped_at: new Date().toISOString() },
          });
          const projects = u.projects as Array<Record<string, unknown>> | undefined;
          if (projects) {
            for (const p of projects) {
              records.push({
                title: textNorm(p.name as string).slice(0, 200),
                url: `${OPC_BASE}/projects/${p.slug || p.id}`,
                summary: textNorm(p.description as string).slice(0, 2000),
                excerpt: textNorm(p.description as string).slice(0, 500),
                author: textNorm(u.name as string),
                category: "product",
                source_key: "opcquan-products",
                source_post_id: String(p.id || p.slug),
                meta: { product: p, founder: u.name, scraped_at: new Date().toISOString() },
              });
            }
          }
        }
        return records;
      },
    },
    news: {
      url: `${OPC_BASE}/news`,
      dataKey: "initialNews",
      targetType: "news",
      sourceName: "opcquan 资讯 (Flight)",
      sourceKey: "opcquan-news",
      transform: (raw) => (raw as Array<Record<string, unknown>>).slice(0, 50).map((n) => ({
        title: textNorm(n.title as string).slice(0, 200),
        url: (n.url as string) || `${OPC_BASE}/news/${n.slug || n.id}`,
        summary: textNorm((n.summary || n.excerpt) as string).slice(0, 2000),
        excerpt: textNorm((n.excerpt || n.summary) as string).slice(0, 500),
        image: (n.coverImage || n.image) ? absUrl(String(n.coverImage || n.image), OPC_BASE) : undefined,
        author: textNorm((n.author || n.source) as string) || "OPC 资讯",
        published_at: (n.publishedAt as string) || new Date().toISOString(),
        category: (n.category as string) || undefined,
        source_key: "opcquan-news",
        source_post_id: String(n.id || n.slug),
        meta: { news: n, scraped_at: new Date().toISOString() },
      })),
    },
    communities: {
      url: `${OPC_BASE}/communities`,
      dataKey: "allCommunities",
      targetType: "community",
      sourceName: "opcquan 社区地图 (Flight)",
      sourceKey: "opcquan-communities",
      transform: (raw) => (raw as Array<Record<string, unknown>>).slice(0, 100).map((c) => ({
        title: textNorm(c.name as string),
        url: `${OPC_BASE}/communities/${c.slug || c.id}`,
        summary: textNorm(c.description as string).slice(0, 2000),
        excerpt: textNorm(c.description as string).slice(0, 500),
        image: (c.coverImage || c.image) ? absUrl(String(c.coverImage || c.image), OPC_BASE) : undefined,
        city: textNorm(c.city as string) || undefined,
        category: "community",
        source_key: "opcquan-communities",
        source_post_id: String(c.id || c.slug),
        meta: { community: c, scraped_at: new Date().toISOString() },
      })),
    },
    venues: {
      url: `${OPC_BASE}/local`,
      dataKey: "cities",
      targetType: "venue",
      sourceName: "opcquan 同城场地 (Flight)",
      sourceKey: "opcquan-venues",
      transform: (raw) => (raw as string[]).map((v, i) => ({
        title: typeof v === "string" ? v : textNorm((v as Record<string, unknown>).name as string),
        url: `${OPC_BASE}/local`,
        city: typeof v === "string" ? v : undefined,
        category: "venue",
        source_key: "opcquan-venues",
        source_post_id: String(i),
        meta: { venue: v, scraped_at: new Date().toISOString() },
      })),
    },
    radar: {
      url: `${OPC_BASE}/radar`,
      dataKey: "issues",
      targetType: "radar",
      sourceName: "opcquan 雷达周报 (Flight)",
      sourceKey: "opcquan-radar",
      transform: (raw) => (raw as Array<Record<string, unknown>>).slice(0, 10).map((r) => ({
        title: `OPC 雷达 第${r.issue || r.id}期`,
        url: `${OPC_BASE}/radar/${r.id || r.issue}`,
        summary: textNorm((r.title || r.summary) as string).slice(0, 2000),
        excerpt: textNorm((r.title || r.summary) as string).slice(0, 500),
        source_key: "opcquan-radar",
        source_post_id: String(r.id || r.issue),
        meta: { radar: r, scraped_at: new Date().toISOString() },
      })),
    },
    events: {
      url: `${OPC_BASE}/events`,
      dataKey: "events",
      targetType: "event",
      sourceName: "opcquan 赛事活动 (Flight)",
      sourceKey: "opcquan-events",
      transform: (raw) => (raw as Array<Record<string, unknown>>).slice(0, 30).map((e) => ({
        title: textNorm((e.title || e.name) as string),
        url: `${OPC_BASE}/events/${e.slug || e.id}`,
        summary: textNorm((e.description || e.summary) as string).slice(0, 2000),
        excerpt: textNorm((e.description || e.summary) as string).slice(0, 500),
        image: (e.coverImage || e.image) ? absUrl(String(e.coverImage || e.image), OPC_BASE) : undefined,
        author: textNorm((e.organizer || e.author) as string) || undefined,
        published_at: (e.startDate || e.start_date || e.date) as string | undefined,
        city: textNorm((e.city || e.location) as string) || undefined,
        category: "event",
        source_key: "opcquan-events",
        source_post_id: String(e.id || e.slug),
        meta: { event: e, scraped_at: new Date().toISOString() },
      })),
    },
    tools: {
      url: `${OPC_BASE}/tools`,
      dataKey: "tools",
      targetType: "tool",
      sourceName: "opcquan 独立工具 (Flight)",
      sourceKey: "opcquan-tools",
      transform: (raw) => (raw as Array<Record<string, unknown>>).slice(0, 30).map((t) => ({
        title: textNorm((t.name || t.title) as string),
        url: `${OPC_BASE}/tools/${t.slug || t.id}`,
        summary: textNorm((t.description || t.summary) as string).slice(0, 2000),
        excerpt: textNorm((t.description || t.summary) as string).slice(0, 500),
        image: (t.logo || t.image) ? absUrl(String(t.logo || t.image), OPC_BASE) : undefined,
        category: textNorm((t.category || t.tag) as string) || undefined,
        source_key: "opcquan-tools",
        source_post_id: String(t.id || t.slug),
        meta: { tool: t, scraped_at: new Date().toISOString() },
      })),
    },
    reports: {
      url: `${OPC_BASE}/news`,
      dataKey: "reports",
      targetType: "report",
      sourceName: "opcquan 原创报告 (Flight)",
      sourceKey: "opcquan-reports",
      transform: (raw) => (raw as Array<Record<string, unknown>>).slice(0, 20).map((r) => ({
        title: textNorm((r.title || r.name) as string),
        url: `${OPC_BASE}/news/${r.slug || r.id}`,
        summary: textNorm((r.summary || r.excerpt || r.description) as string).slice(0, 2000),
        excerpt: textNorm((r.excerpt || r.summary) as string).slice(0, 500),
        image: (r.coverImage || r.image) ? absUrl(String(r.coverImage || r.image), OPC_BASE) : undefined,
        author: textNorm((r.author || r.source) as string) || "OPC圈编辑部",
        published_at: (r.publishedAt || r.date || r.createdAt) as string | undefined,
        category: "REPORT",
        source_key: "opcquan-reports",
        source_post_id: String(r.id || r.slug),
        meta: { report: r, scraped_at: new Date().toISOString() },
      })),
    },
    "weekly-signal": {
      url: `${OPC_BASE}/news`,
      dataKey: "weeklySignals",
      targetType: "weekly_signal",
      sourceName: "opcquan Weekly Signal (Flight)",
      sourceKey: "opcquan-weekly-signal",
      transform: (raw) => (raw as Array<Record<string, unknown>>).slice(0, 10).map((w) => ({
        title: `Weekly Signal 第${w.issue || w.id}期：${textNorm((w.title || w.summary || "") as string).slice(0, 80)}`,
        url: `${OPC_BASE}/news/${w.slug || w.id}`,
        summary: textNorm((w.summary || w.title) as string).slice(0, 2000),
        excerpt: textNorm((w.excerpt || w.summary) as string).slice(0, 500),
        image: (w.coverImage || w.image) ? absUrl(String(w.coverImage || w.image), OPC_BASE) : undefined,
        author: "Weekly Signal",
        published_at: (w.publishedAt || w.date) as string | undefined,
        category: "WEEKLY_SIGNAL",
        source_key: "opcquan-weekly-signal",
        source_post_id: String(w.id || w.slug || w.issue),
        meta: { weekly_signal: w, scraped_at: new Date().toISOString() },
      })),
    },
    "city-ambassadors": {
      url: `${OPC_BASE}/local`,
      dataKey: "ambassadors",
      targetType: "ambassador",
      sourceName: "opcquan 城市主理人 (Flight)",
      sourceKey: "opcquan-ambassadors",
      transform: (raw) => (raw as Array<Record<string, unknown>>).slice(0, 50).map((a) => ({
        title: textNorm((a.name || a.title) as string),
        url: `${OPC_BASE}/local`,
        summary: textNorm((a.bio || a.description) as string).slice(0, 2000),
        excerpt: textNorm((a.bio || a.description) as string).slice(0, 500),
        image: (a.avatar || a.image) ? absUrl(String(a.avatar || a.image), OPC_BASE) : undefined,
        author: textNorm((a.name) as string) || undefined,
        city: textNorm((a.city) as string) || undefined,
        category: "AMBASSADOR",
        source_key: "opcquan-ambassadors",
        source_post_id: String(a.id || a.slug || `${a.city}-${a.name}`),
        meta: { ambassador: a, scraped_at: new Date().toISOString() },
      })),
    },
    policies: {
      url: `${OPC_BASE}/news`,
      dataKey: "policies",
      targetType: "policy",
      sourceName: "opcquan 政策库 (Flight)",
      sourceKey: "opcquan-policies",
      transform: (raw) => (raw as Array<Record<string, unknown>>).slice(0, 50).map((p) => ({
        title: textNorm((p.title || p.name) as string),
        url: `${OPC_BASE}/news/${p.slug || p.id}`,
        summary: textNorm((p.summary || p.description) as string).slice(0, 2000),
        excerpt: textNorm((p.excerpt || p.summary) as string).slice(0, 500),
        author: textNorm((p.region || p.source) as string) || undefined,
        published_at: (p.publishedAt || p.date) as string | undefined,
        category: "POLICY",
        source_key: "opcquan-policies",
        source_post_id: String(p.id || p.slug),
        meta: { policy: p, scraped_at: new Date().toISOString() },
      })),
    },
    demands: {
      url: `${OPC_BASE}/plaza`,
      dataKey: "demands",
      targetType: "demand",
      sourceName: "opcquan 广场需求 (Flight)",
      sourceKey: "opcquan-demands",
      transform: (raw) => (raw as Array<Record<string, unknown>>).slice(0, 30).map((d) => ({
        title: textNorm((d.title || d.name) as string),
        url: `${OPC_BASE}/plaza/${d.slug || d.id}`,
        summary: textNorm((d.description || d.summary) as string).slice(0, 2000),
        excerpt: textNorm((d.excerpt || d.description) as string).slice(0, 500),
        author: textNorm((d.author || d.creator) as string) || undefined,
        city: textNorm((d.city || d.location) as string) || undefined,
        category: textNorm((d.category || d.type) as string) || "DEMAND",
        source_key: "opcquan-demands",
        source_post_id: String(d.id || d.slug),
        meta: { demand: d, scraped_at: new Date().toISOString() },
      })),
    },
  };

  const config = pageMap[page];
  if (!config) throw new Error(`Unknown page: ${page}`);

  // Fetch and parse
  const response = await fetch(config.url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const html = await response.text();
  const payload = extractFlightPayload(html);
  const arr = findJsonArrayInPayload(payload, config.dataKey);
  const data = safeParse(arr);

  // Get or create source
  const { data: existingSource } = await admin
    .from("data_sources")
    .select("id")
    .eq("name", config.sourceName)
    .maybeSingle();

  let sourceId: string;
  if (existingSource) {
    sourceId = existingSource.id;
  } else {
    const { data: newSource, error } = await admin
      .from("data_sources")
      .insert({
        name: config.sourceName,
        kind: "url-quote",
        target_type: config.targetType as never,
        config: { url: config.url, source_key: config.sourceKey, direct: true },
        enabled: true,
      })
      .select("id")
      .single();
    if (error || !newSource) throw new Error(`Failed to create source: ${error?.message}`);
    sourceId = newSource.id;
  }

  // Transform and persist
  const records = config.transform(data);
  let inserted = 0;

  for (const r of records) {
    const hash = createHash("sha256").update(r.url).digest("hex").slice(0, 32);
    const { data: existing } = await admin
      .from("extracted_items")
      .select("id")
      .eq("url_hash", hash)
      .maybeSingle();
    if (existing) continue;

    const { data: ins, error } = await admin
      .from("extracted_items")
      .insert({
        source_id: sourceId as never,
        target_type: config.targetType as never,
        url: r.url,
        url_hash: hash,
        source_post_id: r.source_post_id as never,
        title: r.title,
        summary: r.summary,
        excerpt: r.excerpt,
        image: r.image,
        author: r.author,
        published_at: r.published_at,
        raw_text: JSON.stringify(r.meta).slice(0, 50_000),
        raw_json: r.meta as never,
        normalized_json: { category: r.category, city: r.city, source_key: r.source_key } as unknown as never,
        status: "pending_review" as never,
      })
      .select("id")
      .single();
    if (!error && ins) {
      await admin.from("review_queue").insert({
        extracted_item_id: ins.id,
        target_type: config.targetType as never,
        status: "pending",
      });
      inserted++;
    }
  }

  // Update crawl state
  await admin.from("opcquan_crawl_state").upsert({
    source_key: config.sourceKey,
    last_crawled_at: new Date().toISOString(),
    items_crawled: records.length,
  });

  return { fetched: records.length, inserted };
}
