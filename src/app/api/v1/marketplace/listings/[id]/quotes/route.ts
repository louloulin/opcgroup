import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { requireUser } from "@/lib/auth/guard";
import { recordAudit } from "@/lib/audit/record";

export const dynamic = "force-dynamic";

/**
 * POST /api/v1/marketplace/listings/[id]/quotes
 * Submit a quote against a listing.
 *
 * Body:
 *   - bidder_id (required for human)
 *   - bidder_kind: "human" | "agent" | "hybrid"
 *   - agent_id (required for agent quotes)
 *   - price_cents
 *   - delivery_days
 *   - proposal
 *   - auto_generated (boolean)
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const guard = await requireUser(req);
  if (guard instanceof NextResponse) return guard;
  const { id } = await ctx.params;
  const sb = getAdminClient();
  if (!sb) return NextResponse.json({ error: "supabase_not_configured" }, { status: 503 });

  let body: Record<string, unknown>;
  try { body = await req.json(); }
  catch { return NextResponse.json({ error: "invalid_json" }, { status: 400 }); }

  const { bidder_kind, agent_id, price_cents, delivery_days, proposal, auto_generated, trust_score } = body;

  if (typeof price_cents !== "number" || price_cents < 0) {
    return NextResponse.json({ error: "price_cents required" }, { status: 400 });
  }
  if (typeof proposal !== "string" || proposal.length < 10) {
    return NextResponse.json({ error: "proposal required, min 10 chars" }, { status: 400 });
  }
  if (!bidder_kind || !["human", "agent", "hybrid"].includes(bidder_kind as string)) {
    return NextResponse.json({ error: "bidder_kind invalid" }, { status: 400 });
  }

  // verify listing exists & is open
  const { data: listing } = await sb.from("marketplace_listings").select("status").eq("id", id).single();
  if (!listing) return NextResponse.json({ error: "listing_not_found" }, { status: 404 });
  if (listing.status !== "open") return NextResponse.json({ error: "listing_closed" }, { status: 409 });

  const row = {
    listing_id: id,
    bidder_id: guard.id,
    bidder_kind,
    agent_id: typeof agent_id === "string" ? agent_id : null,
    price_cents,
    currency: typeof body.currency === "string" ? body.currency : "CNY",
    delivery_days: Number(delivery_days) || 7,
    proposal,
    auto_generated: Boolean(auto_generated),
    trust_score: Number(trust_score) || 0,
    status: "pending",
  };

  const { data, error } = await sb
    .from("marketplace_quotes")
    .insert(row)
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await recordAudit({
    subjectKind: "user",
    subjectId: guard.id,
    action: "marketplace.create_quote",
    targetKind: "marketplace_quote",
    targetId: data.id,
    metadata: { listing_id: id, bidder_kind, agent_id },
    req,
  });

  return NextResponse.json({ quote: data }, { status: 201 });
}
