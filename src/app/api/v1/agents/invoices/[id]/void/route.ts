/**
 * POST /api/v1/agents/invoices/[id]/void - mark invoice void.
 *
 * Body: { reason?: string }
 */
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/guard";
import { getAdminClient } from "@/lib/supabase/admin";
import { logError } from "@/lib/observability/log";
import { rateLimitResponse } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

type Body = { reason?: unknown };

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  const limited = rateLimitResponse(req);
  if (limited) return limited as NextResponse;
  const guard = await requireUser(req);
  if (guard instanceof NextResponse) return guard;
  const { id } = await ctx.params;

  let reason: string | null = null;
  try {
    const body = (await req.json()) as Body;
    reason = typeof body.reason === "string" ? body.reason.slice(0, 500) : null;
  } catch {
    // void may be sent without a body
  }

  const admin = getAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "service_unavailable" }, { status: 503 });
  }
  const { data, error } = await admin.rpc("opc_void_invoice" as never, {
    p_invoice_id: id,
    p_reason: reason,
  } as never);
  if (error) {
    logError("agents/invoices.void", error, { invoiceId: id });
    return NextResponse.json({ error: "rpc_failed", detail: (error as { message?: string }).message }, { status: 502 });
  }
  return NextResponse.json({ ok: true, result: data });
}