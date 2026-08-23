import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/**
 * GET /api/v1/marketplace/orders/[id]
 * Order detail + escrow + review status.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const sb = getAdminClient();
  if (!sb) return NextResponse.json({ error: "supabase_not_configured" }, { status: 503 });

  const { data: order, error } = await sb
    .from("marketplace_orders")
    .select("*")
    .eq("id", id)
    .single();
  if (error || !order) return NextResponse.json({ error: error?.message ?? "not_found" }, { status: 404 });

  const [escrowRes, reviewRes] = await Promise.all([
    sb.from("marketplace_escrow").select("*").eq("order_id", id).single(),
    sb.from("marketplace_reviews").select("*").eq("order_id", id).maybeSingle(),
  ]);

  return NextResponse.json({
    order,
    escrow: escrowRes.data,
    review: reviewRes.data,
  });
}

/**
 * PATCH /api/v1/marketplace/orders/[id]
 * Update order status (delivered/completed/cancelled/refunded).
 */
export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const sb = getAdminClient();
  if (!sb) return NextResponse.json({ error: "supabase_not_configured" }, { status: 503 });

  let body: Record<string, unknown>;
  try { body = await req.json(); }
  catch { return NextResponse.json({ error: "invalid_json" }, { status: 400 }); }

  const updates: Record<string, unknown> = {};
  const allowedStatus = ["delivered", "completed", "cancelled", "refunded", "disputed", "in_progress"];
  if (typeof body.status === "string" && allowedStatus.includes(body.status)) {
    updates.status = body.status;
    if (body.status === "completed") updates.completed_at = new Date().toISOString();
  }
  if (typeof body.delivery_url === "string") updates.delivery_url = body.delivery_url;
  if (typeof body.notes === "string") updates.notes = body.notes;
  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "no_updates" }, { status: 400 });
  }

  const { data, error } = await sb
    .from("marketplace_orders")
    .update(updates)
    .eq("id", id)
    .select()
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  // If completed, release escrow
  if (updates.status === "completed") {
    await sb.from("marketplace_escrow")
      .update({ status: "released", released_at: new Date().toISOString(), release_reason: "order_completed" })
      .eq("order_id", id);
  }
  // If cancelled/refunded, refund escrow
  if (updates.status === "cancelled" || updates.status === "refunded") {
    await sb.from("marketplace_escrow")
      .update({ status: "refunded", refunded_at: new Date().toISOString(), release_reason: updates.status as string })
      .eq("order_id", id);
  }

  return NextResponse.json({ order: data });
}
