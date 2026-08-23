import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/**
 * POST /api/v1/marketplace/orders/[id]/review
 * Submit a review (1-5 stars + body).
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const sb = getAdminClient();
  if (!sb) return NextResponse.json({ error: "supabase_not_configured" }, { status: 503 });

  let body: Record<string, unknown>;
  try { body = await req.json(); }
  catch { return NextResponse.json({ error: "invalid_json" }, { status: 400 }); }

  const { reviewer_id, rating, title, body: reviewBody } = body;
  if (!reviewer_id) return NextResponse.json({ error: "reviewer_id required" }, { status: 400 });
  if (typeof rating !== "number" || rating < 1 || rating > 5) {
    return NextResponse.json({ error: "rating must be 1-5" }, { status: 400 });
  }

  const { data: order, error: oerr } = await sb
    .from("marketplace_orders")
    .select("*")
    .eq("id", id)
    .single();
  if (oerr || !order) return NextResponse.json({ error: "order_not_found" }, { status: 404 });
  if (order.status !== "completed") {
    return NextResponse.json({ error: "order_not_completed" }, { status: 409 });
  }

  const reviewee_kind = order.agent_id && order.agent_id === order.seller_id ? "agent" : "human";

  const { data, error } = await sb
    .from("marketplace_reviews")
    .insert({
      order_id: id,
      reviewer_id,
      reviewee_id: order.seller_id,
      reviewee_kind,
      rating,
      title: typeof title === "string" ? title : null,
      body: typeof reviewBody === "string" ? reviewBody : null,
    })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ review: data }, { status: 201 });
}
