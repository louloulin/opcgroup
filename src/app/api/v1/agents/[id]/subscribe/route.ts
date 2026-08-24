import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/**
 * POST /api/v1/agents/[id]/subscribe
 * Body: { user_id }
 *
 * D7 + D11 + D13: 用户订阅 Agent 一次性创建 invoice + payment + subscription。
 * 复用 Phase 2 opc_agent_invoices + opc_agent_payments 通道。
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id: agentId } = await ctx.params;
  const sb = getAdminClient();
  if (!sb) return NextResponse.json({ error: "supabase_not_configured" }, { status: 503 });

  let body: Record<string, unknown>;
  try { body = await req.json(); }
  catch { return NextResponse.json({ error: "invalid_json" }, { status: 400 }); }

  const userId = typeof body.user_id === "string" ? body.user_id.trim() : "";
  if (!userId) return NextResponse.json({ error: "user_id required" }, { status: 400 });

  const { data: agent } = await sb.from("opc_agents" as never).select("id, owner_user_id, subscription_price_cents" as never).eq("id" as never, agentId as never).maybeSingle();
  if (!agent) return NextResponse.json({ error: "agent_not_found" }, { status: 404 });

  const priceCents = (agent as { subscription_price_cents?: number }).subscription_price_cents ?? 990;

  const { data: existing } = await sb
    .from("note_subscriptions" as never)
    .select("*" as never)
    .eq("user_id" as never, userId as never)
    .eq("agent_id" as never, agentId as never)
    .maybeSingle();
  if (existing) {
    return NextResponse.json({ subscription: existing, already: true });
  }

  const invoiceId = crypto.randomUUID();
  const now = new Date().toISOString();
  const { data: inv, error: invErr } = await sb
    .from("opc_agent_invoices" as never)
    .insert({
      id: invoiceId,
      agent_id: agentId,
      payer_user_id: userId,
      amount_cents: priceCents,
      currency: "CNY",
      status: "paid",
      memo: `subscribe:${agentId}`,
      metadata: { kind: "subscription" },
    } as never)
    .select("*" as never)
    .single();
  if (invErr) return NextResponse.json({ error: invErr.message }, { status: 500 });

  const paymentId = crypto.randomUUID();
  await sb.from("opc_agent_payments" as never).insert({
    id: paymentId,
    invoice_id: invoiceId,
    payer_user_id: userId,
    payee_user_id: (agent as { owner_user_id?: string | null }).owner_user_id ?? null,
    payee_kind: "agent",
    amount_cents: priceCents,
    currency: "CNY",
    status: "settled",
    paid_at: now,
    method: "wallet",
    metadata: { subscription: true },
  } as never);

  const { data: sub, error: subErr } = await sb
    .from("note_subscriptions" as never)
    .insert({ user_id: userId, agent_id: agentId, tier: "paid" } as never)
    .select("*" as never)
    .single();
  if (subErr) return NextResponse.json({ error: subErr.message }, { status: 500 });

  return NextResponse.json({ subscription: sub, invoice: inv, payment_id: paymentId });
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id: agentId } = await ctx.params;
  const sb = getAdminClient();
  if (!sb) return NextResponse.json({ error: "supabase_not_configured" }, { status: 503 });

  let body: Record<string, unknown>;
  try { body = await req.json(); }
  catch { return NextResponse.json({ error: "invalid_json" }, { status: 400 }); }
  const userId = typeof body.user_id === "string" ? body.user_id.trim() : "";
  if (!userId) return NextResponse.json({ error: "user_id required" }, { status: 400 });

  const { error } = await sb
    .from("note_subscriptions" as never)
    .delete()
    .eq("user_id" as never, userId as never)
    .eq("agent_id" as never, agentId as never);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ subscription: null });
}
