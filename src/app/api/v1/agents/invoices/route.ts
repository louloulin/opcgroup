/**
 * Invoice CRUD routes.
 *
 *   POST /api/v1/agents/invoices            create draft (opc_create_invoice)
 *   GET  /api/v1/agents/invoices            list caller's invoices (opc_list_invoices)
 *   POST /api/v1/agents/invoices/[id]/issue flip draft -> issued
 *   POST /api/v1/agents/invoices/[id]/pay   record external payment
 *   POST /api/v1/agents/invoices/[id]/void  mark void
 *
 * All routes require auth + rate-limit. The signing happens client-side
 * (Ed25519 over canonical JSON), so the API just forwards the signature
 * bytes to the RPC.
 */
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/guard";
import { getAdminClient } from "@/lib/supabase/admin";
import { logError } from "@/lib/observability/log";
import { rateLimitResponse } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

type CreateBody = {
  agent_id?: unknown;
  line_items?: unknown;
  due_at?: unknown;
  currency?: unknown;
  canonical_json?: unknown;
  signature?: unknown;
};

export async function POST(req: Request): Promise<NextResponse> {
  const limited = rateLimitResponse(req);
  if (limited) return limited as NextResponse;
  const guard = await requireUser(req);
  if (guard instanceof NextResponse) return guard;

  let body: CreateBody;
  try {
    body = (await req.json()) as CreateBody;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const agentId = typeof body.agent_id === "string" ? body.agent_id : null;
  const lineItems = body.line_items;
  const canonical = typeof body.canonical_json === "string" ? body.canonical_json : null;
  const signatureB64 = typeof body.signature === "string" ? body.signature : null;
  const dueAt = typeof body.due_at === "string" ? body.due_at : null;
  const currency = typeof body.currency === "string" ? body.currency : "CNY";
  if (!agentId || !lineItems || !canonical || !signatureB64) {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }
  const signature = base64ToBytes(signatureB64);

  const admin = getAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "service_unavailable" }, { status: 503 });
  }
  const { data, error } = await admin.rpc("opc_create_invoice" as never, {
    p_agent_id: agentId,
    p_line_items: lineItems,
    p_due_at: dueAt,
    p_currency: currency,
    p_canonical_json: canonical,
    p_signature: signature,
  } as never);
  if (error) {
    logError("agents/invoices.create", error, { agentId });
    return NextResponse.json({ error: "rpc_failed", detail: (error as { message?: string }).message }, { status: 502 });
  }
  return NextResponse.json({ ok: true, result: data });
}

export async function GET(req: Request): Promise<NextResponse> {
  const limited = rateLimitResponse(req);
  if (limited) return limited as NextResponse;
  const guard = await requireUser(req);
  if (guard instanceof NextResponse) return guard;

  const url = new URL(req.url);
  const status = url.searchParams.get("status");
  const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit") ?? "20")));
  const offset = Math.max(0, Number(url.searchParams.get("offset") ?? "0"));

  const admin = getAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "service_unavailable" }, { status: 503 });
  }
  const { data, error } = await admin.rpc("opc_list_invoices" as never, {
    p_status: status,
    p_limit: limit,
    p_offset: offset,
  } as never);
  if (error) {
    logError("agents/invoices.list", error);
    return NextResponse.json({ error: "rpc_failed" }, { status: 502 });
  }
  return NextResponse.json({ ok: true, invoices: data });
}

function base64ToBytes(s: string): Uint8Array {
  const clean = s.replace(/-/g, "+").replace(/_/g, "/");
  const buf = typeof Buffer !== "undefined" ? Buffer.from(clean, "base64") : Uint8Array.from(atob(clean), (c) => c.charCodeAt(0));
  return new Uint8Array(buf);
}