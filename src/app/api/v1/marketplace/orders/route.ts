import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/**
 * GET /api/v1/marketplace/orders
 * List orders (filterable by buyer_id, seller_id, status).
 *
 * Query params:
 *   - buyer_id, seller_id, status
 *   - limit (1-100, default 20)
 */
export async function GET(req: Request) {
  const sb = getAdminClient();
  if (!sb) return NextResponse.json({ error: "supabase_not_configured" }, { status: 503 });

  const url = new URL(req.url);
  const buyerId = url.searchParams.get("buyer_id");
  const sellerId = url.searchParams.get("seller_id");
  const status = url.searchParams.get("status");
  const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit")) || 20));

  let q = sb
    .from("marketplace_orders")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (buyerId) q = q.eq("buyer_id", buyerId);
  if (sellerId) q = q.eq("seller_id", sellerId);
  if (status) q = q.eq("status", status);

  const { data, error } = await q;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ orders: data ?? [] });
}

/**
 * POST /api/v1/marketplace/orders
 * Accept a quote → create order + escrow.
 *
 * Body:
 *   - listing_id (required)
 *   - quote_id (required)
 *   - buyer_id (required)
 */
export async function POST(req: Request) {
  const sb = getAdminClient();
  if (!sb) return NextResponse.json({ error: "supabase_not_configured" }, { status: 503 });

  let body: Record<string, unknown>;
  try { body = await req.json(); }
  catch { return NextResponse.json({ error: "invalid_json" }, { status: 400 }); }

  const { listing_id, quote_id, buyer_id } = body;
  if (!listing_id || !quote_id || !buyer_id) {
    return NextResponse.json({ error: "listing_id, quote_id, buyer_id required" }, { status: 400 });
  }

  // fetch quote
  const { data: quote } = await sb
    .from("marketplace_quotes")
    .select("*")
    .eq("id", quote_id)
    .single();
  if (!quote) return NextResponse.json({ error: "quote_not_found" }, { status: 404 });
  if (quote.status !== "pending") return NextResponse.json({ error: "quote_not_pending" }, { status: 409 });
  if (quote.listing_id !== listing_id) return NextResponse.json({ error: "listing_quote_mismatch" }, { status: 400 });

  // platform fee: 10% AI / 12% hybrid / 8% high-value (>=5000 yuan)
  const feeRate = quote.bidder_kind === "agent" ? 0.10
    : quote.bidder_kind === "hybrid" ? 0.12
    : quote.price_cents >= 500000 ? 0.08
    : 0.10;
  const fee = Math.round(quote.price_cents * feeRate);

  // create order
  const { data: order, error: orderErr } = await sb
    .from("marketplace_orders")
    .insert({
      listing_id,
      quote_id,
      buyer_id,
      seller_id: quote.bidder_id,
      agent_id: quote.agent_id,
      amount_cents: quote.price_cents,
      currency: quote.currency,
      platform_fee_cents: fee,
      status: "pending_payment",
    })
    .select()
    .single();

  if (orderErr || !order) {
    return NextResponse.json({ error: orderErr?.message ?? "order_failed" }, { status: 500 });
  }

  // create escrow
  const { data: escrow, error: escrowErr } = await sb
    .from("marketplace_escrow")
    .insert({
      order_id: order.id,
      amount_cents: order.amount_cents,
      currency: order.currency,
      status: "held",
    })
    .select()
    .single();

  // link escrow
  if (escrow && !escrowErr) {
    await sb.from("marketplace_orders").update({ escrow_id: escrow.id }).eq("id", order.id);
  }

  // mark quote accepted, listing in_progress
  await sb.from("marketplace_quotes").update({ status: "accepted" }).eq("id", quote_id);
  await sb.from("marketplace_listings").update({ status: "in_progress" }).eq("id", listing_id);

  return NextResponse.json({ order, escrow }, { status: 201 });
}
