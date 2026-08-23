import { createServerSupabase } from "./server";
import { getAdminClient } from "./admin";
import { likePattern } from "./escape";

/**
 * Get a Supabase client for read paths. Tries server-context (cookie-bound) first,
 * falls back to admin client when no cookie context (e.g. `output: export` build).
 * Use ONLY for public read data; writes must still go through authenticated paths.
 */
async function getReadClient() {
  try {
    const sb = await createServerSupabase();
    if (sb) return sb;
  } catch {
    // cookies() throws under static export build (`dynamic = "error"`).
    // Fall through to admin client below.
  }
  // No cookie context (e.g. static export build, RSC render at build time):
  // fall back to service-role so the public_read_* policies + anon grants still apply.
  return getAdminClient();
}
import type { Database } from "@/lib/database.types";
import {
  communities as fallbackCommunities,
  products as fallbackProducts,
  latestRadar as fallbackRadar,
  allRadarIssues as fallbackAllRadar,
  newsItems as fallbackNews,
} from "@/lib/data";

type Community = Database["public"]["Tables"]["communities"]["Row"] & {
  faq?: { q: string; a: string }[];
};
type Product = Database["public"]["Tables"]["products"]["Row"];
type NewsItem = Database["public"]["Tables"]["news"]["Row"];
type RadarIssue = Database["public"]["Tables"]["radar_issues"]["Row"] & {
  items: Database["public"]["Tables"]["radar_items"]["Row"][];
};

// ============ Communities ============
export async function getCommunities() {
  const supabase = await createServerSupabase();
  if (!supabase) throw new Error("Supabase not configured");
  const { data, error } = await supabase
    .from("communities")
    .select("*")
    .order("created_at", { ascending: false })
    .order("id", { ascending: false });
  if (error) throw error;
  return data;
}

export async function getCommunityById(id: string) {
  const supabase = await createServerSupabase();
  if (!supabase) throw new Error("Supabase not configured");

  const { data: community, error } = await supabase
    .from("communities")
    .select("*")
    .eq("id", id)
    .single();
  if (error || !community) return null;

  const { data: faqs } = await supabase
    .from("community_faqs")
    .select("*")
    .eq("community_id", id)
    .order("sort_order", { ascending: true });

  return {
    ...community,
    faq: faqs?.map((f) => ({ q: f.question, a: f.answer })) || [],
  };
}

// ============ Products ============
export async function getProducts() {
  const supabase = await createServerSupabase();
  if (!supabase) throw new Error("Supabase not configured");
  const { data, error } = await supabase
    .from("products")
    .select("*")
    .order("likes", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .order("id", { ascending: false });
  if (error) throw error;
  return data;
}

// ============ Radar ============
export async function getLatestRadar() {
  const supabase = await createServerSupabase();
  if (!supabase) throw new Error("Supabase not configured");
  const { data: issue, error } = await supabase
    .from("radar_issues")
    .select("*")
    .order("issue", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(1)
    .single();
  if (error || !issue) return null;

  const { data: items } = await supabase
    .from("radar_items")
    .select("*")
    .eq("issue_id", issue.id)
    .order("sort_order", { ascending: true });

  return { ...issue, items: items || [] };
}

export async function getAllRadarIssues() {
  const supabase = await createServerSupabase();
  if (!supabase) throw new Error("Supabase not configured");
  const { data, error } = await supabase
    .from("radar_issues")
    .select("*")
    .order("issue", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data;
}

export async function getRadarIssueById(id: string) {
  const supabase = await createServerSupabase();
  if (!supabase) throw new Error("Supabase not configured");

  // Accept UUID / slug ("radar-N") / plain issue number ("N").
  let issue: any = null;
  const byId = await supabase
    .from("radar_issues")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (byId.data) issue = byId.data;

  if (!issue && /^\d+$/.test(id)) {
    const n = Number(id);
    const byIssue = await supabase
      .from("radar_issues")
      .select("*")
      .eq("issue", n)
      .maybeSingle();
    if (byIssue.data) issue = byIssue.data;
  }

  if (!issue) return null;

  const { data: items } = await supabase
    .from("radar_items")
    .select("*")
    .eq("issue_id", issue.id)
    .order("sort_order", { ascending: true });

  return { ...issue, items: items || [] };
}

export async function getAllRadarIssuesWithItems(): Promise<RadarIssue[]> {
  const supabase = await createServerSupabase();
  if (!supabase) throw new Error("Supabase not configured");
  const issues = await getAllRadarIssues();
  return Promise.all(
    issues.map(async (issue) => {
      const { data: items } = await supabase!
        .from("radar_items")
        .select("*")
        .eq("issue_id", issue.id)
        .order("sort_order", { ascending: true });
      return { ...issue, items: items || [] };
    }),
  );
}

// ============ News ============
export async function getNews() {
  const supabase = await createServerSupabase();
  if (!supabase) throw new Error("Supabase not configured");
  const { data, error } = await supabase
    .from("news")
    .select("*")
    .order("date", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .order("id", { ascending: false });
  if (error) throw error;
  return data;
}

// ============ Safe* wrappers with static fallback ============
export async function getCommunitiesSafe(): Promise<Community[]> {
  try {
    return (await getCommunities()) as Community[];
  } catch {
    return fallbackCommunities as unknown as Community[];
  }
}

export async function getCommunityByIdSafe(
  id: string,
): Promise<Community | null> {
  try {
    return (await getCommunityById(id)) as Community | null;
  } catch {
    return (fallbackCommunities.find((c) => c.id === id) ||
      null) as unknown as Community;
  }
}

export async function getProductsSafe(): Promise<Product[]> {
  try {
    return await getProducts();
  } catch {
    return fallbackProducts as Product[];
  }
}

export async function getLatestRadarSafe(): Promise<RadarIssue | null> {
  try {
    return (await getLatestRadar()) as RadarIssue | null;
  } catch {
    return {
      ...fallbackRadar,
      items: fallbackRadar.items.map((i, idx) => ({
        id: String(idx),
        issue_id: fallbackRadar.id,
        title: i.title,
        source: i.source,
        city: i.city,
        sort_order: idx,
      })),
    } as unknown as RadarIssue;
  }
}

export async function getAllRadarIssuesSafe(): Promise<RadarIssue[]> {
  try {
    return await getAllRadarIssuesWithItems();
  } catch {
    return fallbackAllRadar.map((r, idx) => ({
      ...r,
      id: r.id,
      items: r.items.map((i, iIdx) => ({
        id: String(iIdx),
        issue_id: r.id,
        title: i.title,
        source: i.source,
        city: i.city,
        sort_order: iIdx,
      })),
    })) as unknown as RadarIssue[];
  }
}

export async function getRadarIssueByIdSafe(
  id: string,
): Promise<RadarIssue | null> {
  try {
    return (await getRadarIssueById(id)) as RadarIssue | null;
  } catch {
    const found = fallbackAllRadar.find((r) => r.id === id);
    if (!found) return null;
    return {
      ...found,
      items: found.items.map((i, iIdx) => ({
        id: String(iIdx),
        issue_id: found.id,
        title: i.title,
        source: i.source,
        city: i.city,
        sort_order: iIdx,
      })),
    } as unknown as RadarIssue;
  }
}

export async function getNewsSafe(): Promise<NewsItem[]> {
  try {
    return await getNews();
  } catch {
    return fallbackNews as NewsItem[];
  }
}

// Re-export for use in pages that need raw supabase

type Event = Database["public"]["Tables"]["events"]["Row"];
type Tool = Database["public"]["Tables"]["tools"]["Row"];
type Venue = Database["public"]["Tables"]["venues"]["Row"];
type Model = Database["public"]["Tables"]["model_catalog"]["Row"];

export async function getEvents(): Promise<Event[]> {
  const supabase = await createServerSupabase();
  if (!supabase) throw new Error("Supabase not configured");
  const { data, error } = await supabase
    .from("events")
    .select("*")
    .order("date", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(100);
  if (error) throw error;
  return data ?? [];
}

export async function getTools(): Promise<Tool[]> {
  const supabase = await createServerSupabase();
  if (!supabase) throw new Error("Supabase not configured");
  const { data, error } = await supabase
    .from("tools")
    .select("*")
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(100);
  if (error) throw error;
  return data ?? [];
}

export async function getVenues(): Promise<Venue[]> {
  const supabase = await createServerSupabase();
  if (!supabase) throw new Error("Supabase not configured");
  const { data, error } = await supabase
    .from("venues")
    .select("*")
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(100);
  if (error) throw error;
  return data ?? [];
}

const FALLBACK_EVENTS: Event[] = [];
const FALLBACK_TOOLS: Tool[] = [];
const FALLBACK_VENUES: Venue[] = [];

export async function safeEvents(): Promise<Event[]> {
  try { return await getEvents(); } catch { return FALLBACK_EVENTS; }
}
export async function safeTools(): Promise<Tool[]> {
  try { return await getTools(); } catch { return FALLBACK_TOOLS; }
}
export async function safeVenues(): Promise<Venue[]> {
  try { return await getVenues(); } catch { return FALLBACK_VENUES; }
}

// ============ Models (公开 AI 模型广场, 对标 opcquan.com /models) ============
export async function getModels() {
  const supabase = await createServerSupabase();
  if (!supabase) throw new Error("Supabase not configured");
  const { data, error } = await supabase
    .from("model_catalog")
    .select("*")
    .eq("enabled", true)
    .order("sort_order", { ascending: true });
  if (error) throw error;
  return data;
}

const FALLBACK_MODELS: Model[] = [];
export async function safeModels(): Promise<Model[]> {
  try { return await getModels(); } catch { return FALLBACK_MODELS; }
}

// ============================================================================
// Community notes + Marketplace listings (v1 API surface) — Data layer
// 为什么直接走 Supabase：在 production 部署里 /api/v1/community/* 与 /api/v1/marketplace/* 路由当前被
// fallback 到 404 页面（Vercel 上 `x-matched-path: /404`），Web 端和 App 端都打不通这两类资源。
// 直接走 Supabase PostgREST 同时修好 Web 与 App，并保留 SSR 渲染 + 自动 cookie/anon-key 行为。
// ============================================================================

import { createClient } from "./client";

// ----------- Types (loose; full shape lives in database.types.ts) -----------

export type CommunityNote = {
  id: string;
  author_id: string;
  title: string | null;
  body: string;
  topic: string | null;
  tags: string[] | null;
  images: string[] | null;
  cover_image: string | null;
  like_count: number | null;
  comment_count: number | null;
  view_count: number | null;
  visibility: string | null;
  created_at: string;
  updated_at: string | null;
};

export type CommunityTopic = {
  id: string;
  slug: string;
  name: string;
  note_count: number | null;
};

export type MarketplaceListing = {
  id: string;
  author_id: string;
  title: string;
  description: string | null;
  kind: "demand" | "service";
  status: string;
  category: string | null;
  budget_min_cents: number | null;
  budget_max_cents: number | null;
  created_at: string;
  updated_at: string | null;
};

export type MarketplaceQuote = {
  id: string;
  listing_id: string;
  provider_id: string;
  price_cents: number;
  currency: string;
  delivery_days: number;
  proposal: string;
  status: string;
  auto_generated: boolean;
  trust_score: number;
  created_at: string;
};

// ============================================================================
// Server-side (RSC) helpers — use createServerSupabase + cookies
// ============================================================================

/** List community notes (public visibility). */
export async function listCommunityNotesSafe(
  opts: { topic?: string; search?: string; limit?: number; offset?: number } = {},
): Promise<CommunityNote[]> {
  try {
    const supabase = await getReadClient();
    if (!supabase) return [];
    let q = supabase
      .from("community_notes" as any)
      .select("*")
      .eq("visibility", "public")
      .order("created_at", { ascending: false });
    if (opts.topic) q = q.eq("topic", opts.topic);
    if (opts.search) {
      const pattern = likePattern(opts.search, "contains");
      q = q.or(`title.ilike.${pattern},body.ilike.${pattern}`);
    }
    if (opts.limit) q = q.range(opts.offset ?? 0, (opts.offset ?? 0) + opts.limit - 1);
    const { data } = await q;
    return (data ?? []) as unknown as CommunityNote[];
  } catch {
    return [];
  }
}

/** Single community note by id. */
export async function getCommunityNoteByIdSafe(id: string): Promise<CommunityNote | null> {
  try {
    const supabase = await getReadClient();
    if (!supabase) return null;
    const { data } = await supabase
      .from("community_notes" as any)
      .select("*")
      .eq("id", id)
      .maybeSingle();
    return (data ?? null) as CommunityNote | null;
  } catch {
    return null;
  }
}

/** Listing detail (single) + recent quotes — mirrors /api/v1/marketplace/listings/[id]. */
export async function getMarketplaceListingDetailSafe(
  id: string,
): Promise<{ listing: MarketplaceListing | null; quotes: MarketplaceQuote[] }> {
  try {
    const supabase = await getReadClient();
    if (!supabase) return { listing: null, quotes: [] };
    const { data: listing } = await supabase
      .from("marketplace_listings" as any)
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (!listing) return { listing: null, quotes: [] };
    const { data: quotes } = await supabase
      .from("marketplace_quotes" as any)
      .select("*")
      .eq("listing_id", id)
      .order("trust_score", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(20);
    return {
      listing: listing as unknown as MarketplaceListing,
      quotes: (quotes ?? []) as unknown as MarketplaceQuote[],
    };
  } catch {
    return { listing: null, quotes: [] };
  }
}

/** List marketplace listings (open status). */
export async function listMarketplaceListingsSafe(
  opts: {
    kind?: "demand" | "service";
    status?: string;
    category?: string;
    search?: string;
    limit?: number;
    offset?: number;
  } = {},
): Promise<MarketplaceListing[]> {
  try {
    const supabase = await getReadClient();
    if (!supabase) return [];
    let q = supabase
      .from("marketplace_listings" as any)
      .select("*")
      .order("created_at", { ascending: false });
    if (opts.kind) q = q.eq("kind", opts.kind);
    if (opts.status) q = q.eq("status", opts.status);
    else q = q.eq("status", "open");
    if (opts.category) q = q.eq("category", opts.category);
    if (opts.search) {
      const pattern = likePattern(opts.search, "contains");
      q = q.or(`title.ilike.${pattern},description.ilike.${pattern}`);
    }
    if (opts.limit) q = q.range(opts.offset ?? 0, (opts.offset ?? 0) + opts.limit - 1);
    const { data } = await q;
    return (data ?? []) as unknown as MarketplaceListing[];
  } catch {
    return [];
  }
}

/** Combined feed (notes + open listings + topics) — mirrors /api/v1/community/feed. */
export async function getCommunityFeedSafe(limit = 20): Promise<{
  notes: CommunityNote[];
  listings: MarketplaceListing[];
  topics: CommunityTopic[];
}> {
  try {
    const supabase = await getReadClient();
    if (!supabase) return { notes: [], listings: [], topics: [] };
    const [notesRes, listingsRes, topicsRes] = await Promise.all([
      supabase
        .from("community_notes" as any)
        .select("*")
        .eq("visibility", "public")
        .order("created_at", { ascending: false })
        .limit(limit),
      supabase
        .from("marketplace_listings" as any)
        .select("*")
        .eq("status", "open")
        .order("created_at", { ascending: false })
        .limit(10),
      supabase
        .from("community_topics" as any)
        .select("*")
        .order("note_count", { ascending: false })
        .limit(8),
    ]);
    return {
      notes: (notesRes.data ?? []) as unknown as CommunityNote[],
      listings: (listingsRes.data ?? []) as unknown as MarketplaceListing[],
      topics: (topicsRes.data ?? []) as unknown as CommunityTopic[],
    };
  } catch {
    return { notes: [], listings: [], topics: [] };
  }
}

/** Get a single marketplace order (server-side, safe). */
export type MarketplaceOrder = {
  id: string;
  listing_id: string;
  buyer_id: string;
  seller_id: string;
  agent_id: string | null;
  amount_cents: number;
  currency: string;
  platform_fee_cents: number;
  status: string;
  delivery_url: string | null;
  notes: string | null;
  created_at: string;
  completed_at: string | null;
};

export async function getMarketplaceOrderByIdSafe(
  id: string,
): Promise<MarketplaceOrder | null> {
  try {
    const supabase = await getReadClient();
    if (!supabase) return null;
    const { data } = await supabase
      .from("marketplace_orders" as any)
      .select("*")
      .eq("id", id)
      .maybeSingle();
    return (data ?? null) as MarketplaceOrder | null;
  } catch {
    return null;
  }
}
