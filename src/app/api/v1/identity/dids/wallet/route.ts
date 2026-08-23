/**
 * POST /api/v1/identity/dids/wallet
 *
 * Body: { message: string; signature: `0x${string}`; chainId: number; address: `0x${string}` }
 *
 * Verifies an EIP-4361 signature and, on success, replaces the matching
 * `pending:siwe:<nonce>` row in `user_identities` with a real did:pkh record.
 * If the user has no primary DID yet, this one is auto-promoted.
 *
 * viem is lazy-imported so the global bundle stays small.
 */
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/guard";
import { verifySiweSignature } from "@/lib/identity/siwe";
import { getAdminClient } from "@/lib/supabase/admin";
import { recordAudit } from "@/lib/audit/record";
import { logError } from "@/lib/observability/log";
import { rateLimitResponse } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

type BindBody = {
  message: string;
  signature: `0x${string}`;
  chainId: number;
  address: `0x${string}`;
};

export async function POST(req: Request): Promise<NextResponse> {
  const limited = rateLimitResponse(req);
  if (limited) return limited as NextResponse;
  const guard = await requireUser(req);
  if (guard instanceof NextResponse) return guard;

  let body: BindBody;
  try {
    body = (await req.json()) as BindBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (!body?.message || !body?.signature || !body?.chainId || !body?.address) {
    return NextResponse.json({ error: "message, signature, chainId, address required" }, { status: 400 });
  }

  const admin = getAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Service unavailable" }, { status: 503 });
  }

  // Pull the pending nonce row for this user.
  const { data: pendingRows, error: pendingErr } = await admin
    .from("user_identities" as never)
    .select("id, did, metadata")
    .eq("user_id" as never, guard.id)
    .like("did" as never, "pending:siwe:%")
    .order("created_at" as never, { ascending: false })
    .limit(1);

  if (pendingErr) {
    logError("identity/wallet/pending", pendingErr, { userId: guard.id });
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
  const pendingRow = (pendingRows as unknown as Array<{ id: string; did: string; metadata: { siwe_pending?: { nonce: string; expiresAt: string } } }>) ?? [];
  const pending = pendingRow[0];
  if (!pending?.metadata?.siwe_pending) {
    return NextResponse.json({ error: "No pending nonce; request /api/v1/auth/siwe/nonce first" }, { status: 409 });
  }
  const { nonce, expiresAt } = pending.metadata.siwe_pending;
  if (new Date(expiresAt).getTime() < Date.now()) {
    await admin.from("user_identities" as never).delete().eq("id" as never, pending.id);
    return NextResponse.json({ error: "Nonce expired; request a new one" }, { status: 410 });
  }

  // Verify the signature.
  let host = "";
  try {
    host = new URL(req.url).host;
  } catch {
    host = req.headers.get("host") ?? "";
  }

  let verification;
  try {
    verification = await verifySiweSignature({
      message: body.message,
      signature: body.signature,
      expectedNonce: nonce,
      expectedDomain: host,
      expectedAddress: body.address,
      chainId: body.chainId,
    });
  } catch (e) {
    logError("identity/wallet/verify", e instanceof Error ? e : new Error(String(e)), { userId: guard.id });
    return NextResponse.json({ error: "Signature verification failed" }, { status: 400 });
  }
  if (!verification.ok) {
    return NextResponse.json({ error: verification.reason }, { status: 400 });
  }

  // Replace the pending row with the real did:pkh.
  const did = verification.did;
  const now = new Date().toISOString();
  const { error: replaceErr } = await admin
    .from("user_identities" as never)
    .update({
      did,
      chain_id: verification.chainId,
      address: verification.address,
      verified_at: now,
      metadata: {},
    } as never)
    .eq("id" as never, pending.id);

  if (replaceErr) {
    // Possibly the same (chainId, address) is already bound by this user;
    // check and upsert idempotently.
    const { data: existing } = await admin
      .from("user_identities" as never)
      .select("id")
      .eq("user_id" as never, guard.id)
      .eq("did" as never, did)
      .limit(1);
    const existingRows = (existing as unknown as Array<{ id: string }>) ?? [];
    if (existingRows[0]) {
      await admin.from("user_identities" as never).delete().eq("id" as never, pending.id);
      return NextResponse.json({ did, alreadyBound: true }, { status: 200 });
    }
    logError("identity/wallet/replace", replaceErr, { userId: guard.id, did });
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }

  // If this is the first DID, the BEFORE INSERT trigger won't fire because
  // the row was inserted with is_primary=false. Promote it manually.
  const { data: primaries } = await admin
    .from("user_identities" as never)
    .select("id")
    .eq("user_id" as never, guard.id)
    .eq("is_primary" as never, true)
    .limit(1);
  if (!((primaries as unknown as unknown[]) ?? []).length) {
    await admin.from("user_identities" as never).update({ is_primary: true } as never).eq("id" as never, pending.id);
  }

  await recordAudit({
    subjectKind: "user",
    subjectId: guard.id,
    action: "identity.bind",
    targetKind: "did",
    targetId: did,
    metadata: { method: "pkh", chainId: verification.chainId },
    req,
  });

  return NextResponse.json({ did, chainId: verification.chainId, address: verification.address });
}