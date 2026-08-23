/**
 * GET /api/v1/identity/dids
 *
 * Returns every DID bound to the calling user, ordered by is_primary DESC then
 * created_at ASC. Admin-only metadata is filtered out.
 */
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/guard";
import { getAdminClient } from "@/lib/supabase/admin";
import { logError } from "@/lib/observability/log";

export const dynamic = "force-dynamic";

type UserIdentityRow = {
  id: string;
  did: string;
  method: string;
  chain_id: number | null;
  address: string | null;
  public_key: string | null;
  is_primary: boolean;
  verified_at: string | null;
  created_at: string;
  updated_at: string;
};

export async function GET(req: Request): Promise<NextResponse> {
  const guard = await requireUser(req);
  if (guard instanceof NextResponse) return guard;

  const admin = getAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Service unavailable" }, { status: 503 });
  }

  const { data, error } = await admin
    .from("user_identities" as never)
    .select("id, did, method, chain_id, address, public_key, is_primary, verified_at, created_at, updated_at")
    .eq("user_id" as never, guard.id)
    .order("is_primary" as never, { ascending: false })
    .order("created_at" as never, { ascending: true });

  if (error) {
    logError("identity/dids", error, { userId: guard.id });
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }

  return NextResponse.json({
    identities: (data as unknown as UserIdentityRow[]) ?? [],
    primaryDid: ((data as unknown as UserIdentityRow[]) ?? []).find((r) => r.is_primary)?.did ?? null,
  });
}