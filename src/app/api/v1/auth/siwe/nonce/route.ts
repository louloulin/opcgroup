/**
 * GET /api/v1/auth/siwe/nonce
 *
 * Mints a fresh EIP-4361 nonce for the calling user. The nonce is stored in
 * `user_identities.metadata.siwe_pending` (jsonb) keyed by the caller's
 * auth.uid(). The nonce is valid for 10 minutes and is single-use; the
 * matching /identity/dids/wallet call consumes it.
 */
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/guard";
import { newSiweNonce } from "@/lib/identity/siwe";
import { getAdminClient } from "@/lib/supabase/admin";
import { logError } from "@/lib/observability/log";
import { rateLimitResponse } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

const NONCE_TTL_SECONDS = 600;

export async function GET(req: Request): Promise<NextResponse> {
  const limited = rateLimitResponse(req);
  if (limited) return limited as NextResponse;
  const guard = await requireUser(req);
  if (guard instanceof NextResponse) return guard;

  const nonce = newSiweNonce();
  const expiresAt = new Date(Date.now() + NONCE_TTL_SECONDS * 1000).toISOString();
  const admin = getAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Service unavailable" }, { status: 503 });
  }

  const { error } = await admin
    .from("user_identities" as never)
    .insert({
      user_id: guard.id,
      did: `pending:siwe:${nonce}`,
      method: "pkh",
      is_primary: false,
      verified_at: null,
      metadata: {
        siwe_pending: {
          nonce,
          expiresAt,
        },
      },
    } as never);

  if (error) {
    logError("identity/siwe/nonce", error, { userId: guard.id });
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }

  return NextResponse.json({ nonce, expiresAt }, {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}