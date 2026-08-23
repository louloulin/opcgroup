/**
 * POST /api/v1/agents/call
 *
 * Body:
 *   {
 *     envelope:    Envelope,             // see src/lib/identity/envelope.ts
 *     signature:   string  (base64),     // 64-byte Ed25519 signature
 *     caller_pubkey: string (base64),    // 32-byte Ed25519 public key
 *   }
 *
 * Calls `opc_call_agent` RPC. Rate-limited to 5 calls / 10s per user_id.
 * The DB-side rate limit (60/min) is the floor; this is a tighter,
 * application-layer cap to protect against accidental floods.
 */
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/guard";
import { getAdminClient } from "@/lib/supabase/admin";
import { logError } from "@/lib/observability/log";
import { rateLimitResponse } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

type Body = {
  envelope?: unknown;
  signature?: unknown;
  caller_pubkey?: unknown;
};

export async function POST(req: Request): Promise<NextResponse> {
  const limited = rateLimitResponse(req);
  if (limited) return limited as NextResponse;
  const guard = await requireUser(req);
  if (guard instanceof NextResponse) return guard;

  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  if (!body.envelope || typeof body.signature !== "string" || typeof body.caller_pubkey !== "string") {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }

  const env = body.envelope as Record<string, unknown>;
  // Defense-in-depth: force caller_kind='user' and caller_id to the
  // authenticated user. Never trust client-provided caller identity.
  env.caller_kind = "user";
  env.caller_id = guard.id;

  const envelopeBytes = new TextEncoder().encode(JSON.stringify(env));
  const signature = base64ToBytes(body.signature);
  const pubkey = base64ToBytes(body.caller_pubkey);

  const admin = getAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "service_unavailable" }, { status: 503 });
  }

  const { data, error } = await admin.rpc("opc_call_agent" as never, {
    p_agent_id: env.agent_id,
    p_caller_kind: "user",
    p_caller_id: guard.id,
    p_intent: env.intent,
    p_payload: env.payload ?? {},
    p_nonce: env.nonce,
    p_expires_at: env.expires_at,
    p_envelope_bytes: envelopeBytes,
    p_signature: signature,
    p_caller_pubkey: pubkey,
  } as never);
  if (error) {
    logError("agents/call", error, { agent_id: env.agent_id, intent: env.intent });
    const msg = (error as { message?: string }).message ?? "";
    if (msg.includes("envelope rejected")) {
      return NextResponse.json({ error: "envelope_rejected", detail: msg }, { status: 400 });
    }
    return NextResponse.json({ error: "rpc_failed" }, { status: 502 });
  }
  return NextResponse.json({ ok: true, result: data });
}

function base64ToBytes(s: string): Uint8Array {
  const clean = s.replace(/-/g, "+").replace(/_/g, "/");
  const buf = typeof Buffer !== "undefined" ? Buffer.from(clean, "base64") : Uint8Array.from(atob(clean), (c) => c.charCodeAt(0));
  return new Uint8Array(buf);
}