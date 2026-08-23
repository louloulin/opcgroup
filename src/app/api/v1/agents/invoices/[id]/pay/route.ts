/**
 * POST /api/v1/agents/invoices/[id]/pay — record external payment.
 *
 * Body: { method, external_ref, amount_cents, currency? }
 */
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/guard";
import { getAdminClient } from "@/lib/supabase/admin";
import { logError } from "@/lib/observability/log";
import { rateLimitResponse } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

type Body = { method?: unknown; external_ref?: unknown; amount_cents?: unknown; currency?: unknown };

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  const limited = rateLimitResponse(req);
  if (limited) return limited as NextResponse;
  const guard = await requireUser(req);
  if (guard instanceof NextResponse) return guard;
  const { id } = await ctx.params;

  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const method = typeof body.method === "string" ? body.method : null;
  const externalRef = typeof body.external_ref === "string" ? body.external_ref : null;
  const amount = typeof body.amount_cents === "number" ? body.amount_cents : null;
  const currency = typeof body.currency === "string" ? body.currency : "CNY";
  if (!method || !externalRef || amount === null || amount <= 0) {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }

  const admin = getAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "service_unavailable" }, { status: 503 });
  }
  const { data, error } = await admin.rpc("opc_pay_invoice" as never, {
    p_invoice_id: id,
    p_method: method,
    p_external_ref: externalRef,
    p_amount_cents: amount,
    p_currency: currency,
  } as never);
  if (error) {
    logError("agents/invoices.pay", error, { invoiceId: id });
    return NextResponse.json({ error: "rpc_failed", detail: (error as { message?: string }).message }, { status: 502 });
  }
  return NextResponse.json({ ok: true, result: data });
}