import { createClient } from "./client";
import { likePattern } from "./escape";

/**
 * Browser/App-side Supabase data helpers.
 *
 * 行为：
 * - Web mode: `createClient()` 走 `@supabase/ssr` cookie，与 SSR 一致
 * - App mode: `createClient()` 走 `localStorage`（@supabase/supabase-js vanilla client），
 *   配合 auth-persistence.ts 自动恢复 session
 *
 * 这些函数对应原来 /api/v1/community/* 与 /api/v1/marketplace/* 的 GET 路径；
 * 那些 v1 route 在 production 当前 404，所以无论是 Web 端还是 App 端，都直接走 Supabase 取数据。
 */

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

export type MarketplaceListing = {
  id: string;
  author_id: string;
  title: string;
  description: string | null;
  kind: string;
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

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

function err<E = never>(e: string): Result<E> {
  return { ok: false, error: e };
}

export async function listCommunityNotes(opts: {
  topic?: string;
  search?: string;
  limit?: number;
  offset?: number;
} = {}): Promise<Result<CommunityNote[]>> {
  try {
    const sb = createClient();
    if (!sb) return err("supabase_not_configured");
    let q = sb
      .from("community_notes" as any)
      .select("*")
      .eq("visibility", "public")
      .order("created_at", { ascending: false });
    if (opts.topic) q = q.eq("topic", opts.topic);
    if (opts.search) {
      const pattern = likePattern(opts.search, "contains");
      q = q.or(`title.ilike.${pattern},body.ilike.${pattern}`);
    }
    if (opts.limit)
      q = q.range(opts.offset ?? 0, (opts.offset ?? 0) + opts.limit - 1);
    const { data, error } = await q;
    if (error) return err(error.message);
    return { ok: true, data: (data ?? []) as unknown as CommunityNote[] };
  } catch (e) {
    return err((e as Error).message ?? "unknown_error");
  }
}

export async function getCommunityNoteById(
  id: string,
): Promise<Result<CommunityNote | null>> {
  try {
    const sb = createClient();
    if (!sb) return err("supabase_not_configured");
    const { data, error } = await sb
      .from("community_notes" as any)
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) return err(error.message);
    return { ok: true, data: (data ?? null) as CommunityNote | null };
  } catch (e) {
    return err((e as Error).message ?? "unknown_error");
  }
}

export async function getMarketplaceListingDetail(
  id: string,
): Promise<Result<{ listing: MarketplaceListing | null; quotes: MarketplaceQuote[] }>> {
  try {
    const sb = createClient();
    if (!sb) return err("supabase_not_configured");
    const { data: listing, error } = await sb
      .from("marketplace_listings" as any)
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) return err(error.message);
    if (!listing) return { ok: true, data: { listing: null, quotes: [] } };
    const { data: quotes, error: qErr } = await sb
      .from("marketplace_quotes" as any)
      .select("*")
      .eq("listing_id", id)
      .order("trust_score", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(20);
    if (qErr) return err(qErr.message);
    return {
      ok: true,
      data: {
        listing: listing as unknown as MarketplaceListing,
        quotes: (quotes ?? []) as unknown as MarketplaceQuote[],
      },
    };
  } catch (e) {
    return err((e as Error).message ?? "unknown_error");
  }
}

export async function listMarketplaceListings(
  opts: {
    status?: string;
    kind?: string;
    limit?: number;
  } = {},
): Promise<Result<MarketplaceListing[]>> {
  try {
    const sb = createClient();
    if (!sb) return err("supabase_not_configured");
    let q = sb
      .from("marketplace_listings" as any)
      .select("*")
      .order("created_at", { ascending: false });
    if (opts.status) q = q.eq("status", opts.status);
    else q = q.eq("status", "open");
    if (opts.kind) q = q.eq("kind", opts.kind);
    if (opts.limit) q = q.limit(opts.limit);
    const { data, error } = await q;
    if (error) return err(error.message);
    return { ok: true, data: (data ?? []) as unknown as MarketplaceListing[] };
  } catch (e) {
    return err((e as Error).message ?? "unknown_error");
  }
}
