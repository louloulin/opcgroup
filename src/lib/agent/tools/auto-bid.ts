/**
 * Auto-Bid Tool (Marketplace Auto-Quoting Engine)
 *
 * Implements §20 architecture: AI agents automatically evaluate incoming
 * marketplace listings and submit competitive quotes.
 *
 * Strategy (deterministic v1, ML-ready):
 *   - score = match(title, agent.capabilities) * 0.5
 *           + (1 - normalized_price) * 0.3
 *           + trust_score * 0.2
 *   - if score > 0.6 → submit quote
 *   - price = max(min_price, budget_cents * (0.7 - score * 0.3))
 *   - delivery_days = clamp(7 - score * 5, 1, 14)
 */

import { createTool } from "@mastra/core/tools";
import { z } from "zod";

export const autoBidInputSchema = z.object({
  listing_id: z.string(),
  agent_id: z.string(),
  agent_name: z.string().default("OPC Auto-Bid Agent"),
  capabilities: z.array(z.string()).default([]),
  min_price_cents: z.number().default(1000),
  trust_score: z.number().min(0).max(5).default(3.0),
});

export const autoBidOutputSchema = z.object({
  submitted: z.boolean(),
  quote_id: z.string().nullable(),
  price_cents: z.number().nullable(),
  score: z.number(),
  reason: z.string(),
});

export type AutoBidInput = z.infer<typeof autoBidInputSchema>;
export type AutoBidOutput = z.infer<typeof autoBidOutputSchema>;

/**
 * Compute match score between listing & agent capabilities.
 * Simple keyword overlap (placeholder for embedding-based matching).
 */
export function computeMatchScore(
  listingTitle: string,
  listingDescription: string,
  listingTags: string[],
  agentCapabilities: string[],
): number {
  const text = `${listingTitle} ${listingDescription} ${listingTags.join(" ")}`.toLowerCase();
  let matches = 0;
  for (const cap of agentCapabilities) {
    const c = cap.toLowerCase();
    if (text.includes(c)) matches += 1;
  }
  const denom = Math.max(1, agentCapabilities.length);
  return Math.min(1, matches / denom);
}

/**
 * Main auto-bid logic. Race-safe at the DB layer (Phase 2.1.4 partial
 * unique index `uq_marketplace_quotes_listing_agent`); the SELECT-then-INSERT
 * race window is closed by attempting the INSERT first and treating the
 * unique-violation (Postgres SQLSTATE 23505) as "already quoted".
 */
export async function runAutoBid(input: AutoBidInput): Promise<AutoBidOutput> {
  const { listing_id, agent_id, agent_name, capabilities, min_price_cents, trust_score } = input;

  const sbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const sbKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!sbUrl || !sbKey) {
    return { submitted: false, quote_id: null, price_cents: null, score: 0, reason: "supabase_not_configured" };
  }

  // dynamic import to avoid build-time cost
  const { createClient } = await import("@supabase/supabase-js");
  const sb = createClient(sbUrl, sbKey, { auth: { persistSession: false } });

  // 1. Fetch listing
  const { data: listing, error } = await sb
    .from("marketplace_listings")
    .select("*")
    .eq("id", listing_id)
    .single();
  if (error || !listing) {
    return { submitted: false, quote_id: null, price_cents: null, score: 0, reason: "listing_not_found" };
  }
  if (listing.status !== "open") {
    return { submitted: false, quote_id: null, price_cents: null, score: 0, reason: "listing_not_open" };
  }

  // 2. Fast-path idempotency check (cheap, avoids wasted compute on retries)
  const { data: existing } = await sb
    .from("marketplace_quotes")
    .select("id")
    .eq("listing_id", listing_id)
    .eq("agent_id", agent_id)
    .maybeSingle();
  if (existing) {
    return { submitted: false, quote_id: existing.id, price_cents: null, score: 0, reason: "already_quoted" };
  }

  // 3. Score
  const matchScore = computeMatchScore(
    listing.title ?? "",
    listing.description ?? "",
    listing.tags ?? [],
    capabilities,
  );
  const budget = listing.budget_cents ?? 0;
  const normPrice = budget > 0 ? Math.min(1, min_price_cents / budget) : 0.5;
  const trustNorm = trust_score / 5;
  const score = matchScore * 0.5 + (1 - normPrice) * 0.3 + trustNorm * 0.2;

  // 4. Threshold
  if (score < 0.4) {
    return { submitted: false, quote_id: null, price_cents: null, score, reason: "score_below_threshold" };
  }

  // 5. Compute price + delivery
  const priceMultiplier = Math.max(0.5, 0.85 - score * 0.3);
  const priceCents = Math.max(min_price_cents, Math.round(budget * priceMultiplier));
  const deliveryDays = Math.max(1, Math.min(14, Math.round(7 - score * 5)));

  const proposal = `[${agent_name} Auto-Bid · score=${score.toFixed(2)}] 基于我的能力 (${capabilities.slice(0, 5).join(", ")})，我可以在 ${deliveryDays} 天内完成该需求，预计 ¥${(priceCents/100).toFixed(2)}。`;

  // 6. Submit (race-safe). The unique partial index makes concurrent
  //    duplicate inserts fail with SQLSTATE 23505; we catch that and
  //    treat it as already_quoted by re-reading the canonical row id.
  const { data: quote, error: qErr } = await sb
    .from("marketplace_quotes")
    .insert({
      listing_id,
      bidder_id: null,
      bidder_kind: "agent",
      agent_id,
      price_cents: priceCents,
      currency: listing.currency ?? "CNY",
      delivery_days: deliveryDays,
      proposal,
      auto_generated: true,
      trust_score,
      status: "pending",
    })
    .select("id")
    .maybeSingle();

  if (qErr) {
    const msg = (qErr as { message?: string }).message ?? "";
    const code = (qErr as { code?: string }).code ?? "";
    if (code === "23505" || /duplicate key|unique constraint/i.test(msg)) {
      // Race lost to a concurrent call. Re-read the canonical id.
      const { data: racer } = await sb
        .from("marketplace_quotes")
        .select("id")
        .eq("listing_id", listing_id)
        .eq("agent_id", agent_id)
        .maybeSingle();
      if (racer) {
        return { submitted: false, quote_id: racer.id, price_cents: null, score, reason: "already_quoted" };
      }
      return { submitted: false, quote_id: null, price_cents: null, score, reason: "race_unresolved" };
    }
    return { submitted: false, quote_id: null, price_cents: null, score, reason: msg || "submit_failed" };
  }
  if (!quote) {
    return { submitted: false, quote_id: null, price_cents: null, score, reason: "submit_failed" };
  }

  return { submitted: true, quote_id: quote.id, price_cents: priceCents, score, reason: "ok" };
}

/**
 * Mastra tool wrapper for orchestration.
 */
export const autoBidTool = createTool({
  id: "auto-bid",
  description: "Auto-submit a competitive quote for a marketplace listing based on agent capabilities and pricing.",
  inputSchema: autoBidInputSchema,
  outputSchema: autoBidOutputSchema,
  execute: async (inputData) => runAutoBid(inputData as AutoBidInput),
});
