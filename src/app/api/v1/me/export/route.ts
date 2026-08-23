import { NextResponse } from "next/server";
import { createHmac } from "crypto";
import { createServerSupabase } from "@/lib/supabase/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { buildZip } from "@/lib/portability/zip";
import { requireSecret, MissingRequiredEnvError } from "@/lib/env";
import { logError } from "@/lib/observability/log";
import { rateLimitResponse } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

const EXPORT_SCHEMA_V1 = "opc-export/v1";
const EXPORT_SCHEMA_V2 = "opc-export/v2";
const EXPORT_MANIFEST_TYPE = "opc-user-export";

/**
 * GET /api/v1/me/export — Returns a signed zip with the current user's data.
 *
 * Requires authenticated user. The zip contains:
 *   manifest.json — schema version, node_id, user_hash, exported_at, contents list
 *   signature.txt — HMAC-SHA256 of manifest.json using service-role key (for tamper detection)
 *   profile.json — public-safe user fields
 *   marketplace_listings.json — listings where author_id = user.id
 *   marketplace_reviews.json  — reviews where reviewer_id = user.id
 *   marketplace_quotes.json   — quotes where bidder_id = user.id
 *   community_notes.json      — notes where author_id = user.id
 *   favorites.json            — product_likes where user_id = user.id
 *
 * Phase 0 scope (this RFC change). Phase 1 adds user_identities.json (DID).
 * Phase 4 adds federation metadata.
 *
 * Schema selection:
 *   - If the caller has ≥1 bound DID, the manifest schema is `opc-export/v2`
 *     and `user_identities.json` is included in the zip.
 *   - Otherwise the manifest schema is `opc-export/v1` (backward-compatible).
 *
 * v1 importers continue to work — they ignore the new file.
 */
export async function GET(req: Request) {
  const limited = rateLimitResponse(req);
  if (limited) return limited as Response;
  try {
    requireSecret("SUPABASE_SERVICE_ROLE_KEY");
  } catch (e) {
    if (e instanceof MissingRequiredEnvError) {
      return NextResponse.json({ error: `${e.envName} required` }, { status: 503 });
    }
    throw e;
  }
  const supabase = await createServerSupabase();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }

  const { data: userResp } = await supabase.auth.getUser();
  const user = userResp?.user;
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const admin = getAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Admin client unavailable" }, { status: 503 });
  }

  const userHash = await hmacUserId(user.id);
  const exportedAt = new Date().toISOString();
  const nodeId = "opc-main";

  // Parallel fetch of all owned content. Identities are pulled last because
  // the schema version is decided by whether the user has any DID.
  const [profile, listings, reviews, quotes, notes, favorites, identities] = await Promise.all([
    fetchProfile(admin, user),
    fetchOwned(admin, "marketplace_listings", "author_id", user.id),
    fetchOwned(admin, "marketplace_reviews", "reviewer_id", user.id),
    fetchOwned(admin, "marketplace_quotes", "bidder_id", user.id),
    fetchOwned(admin, "community_notes", "author_id", user.id),
    fetchOwned(admin, "product_likes", "user_id", user.id),
    fetchIdentities(admin, user.id),
  ]);

  const schema = identities.length > 0 ? EXPORT_SCHEMA_V2 : EXPORT_SCHEMA_V1;
  const contents: string[] = [
    "manifest.json",
    "signature.txt",
    "profile.json",
    "marketplace_listings.json",
    "marketplace_reviews.json",
    "marketplace_quotes.json",
    "community_notes.json",
    "favorites.json",
  ];
  if (schema === EXPORT_SCHEMA_V2) contents.push("user_identities.json");

  const manifest = {
    type: EXPORT_MANIFEST_TYPE,
    schema,
    node_id: nodeId,
    user_hash: userHash,
    exported_at: exportedAt,
    counts: {
      marketplace_listings: listings.length,
      marketplace_reviews: reviews.length,
      marketplace_quotes: quotes.length,
      community_notes: notes.length,
      favorites: favorites.length,
      user_identities: identities.length,
    },
    contents,
  };

  const manifestJson = JSON.stringify(manifest, null, 2);
  const signature = signManifest(manifestJson);

  const files: Record<string, string> = {
    "manifest.json": manifestJson,
    "signature.txt": signature,
    "profile.json": JSON.stringify(profile, null, 2),
    "marketplace_listings.json": JSON.stringify(listings, null, 2),
    "marketplace_reviews.json": JSON.stringify(reviews, null, 2),
    "marketplace_quotes.json": JSON.stringify(quotes, null, 2),
    "community_notes.json": JSON.stringify(notes, null, 2),
    "favorites.json": JSON.stringify(favorites, null, 2),
  };
  if (schema === EXPORT_SCHEMA_V2) {
    files["user_identities.json"] = JSON.stringify(identities, null, 2);
  }

  const zip = buildZip(files);

  // Audit log entry (best-effort, does not block export).
  await admin.from("audit_log" as never).insert({
    action: "user.export",
    actor_id: user.id,
    payload: { counts: manifest.counts, size_bytes: zip.length, schema },
  } as never).then(() => null, () => null);

  const filename = `opc-export-${nodeId}-${exportedAt.replace(/[:.]/g, "-")}.zip`;
  return new NextResponse(new Uint8Array(zip), {
    status: 200,
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Content-Length": String(zip.length),
      "Cache-Control": "no-store",
      "X-Export-Schema": schema,
    },
  });
}

async function hmacUserId(userId: string): Promise<string> {
  const secret = requireSecret("SUPABASE_SERVICE_ROLE_KEY");
  return createHmac("sha256", secret).update(userId).digest("hex").slice(0, 16);
}

function signManifest(manifestJson: string): string {
  const secret = requireSecret("SUPABASE_SERVICE_ROLE_KEY");
  const hmac = createHmac("sha256", secret).update(manifestJson).digest("hex");
  return `hmac-sha256=${hmac}`;
}

async function fetchProfile(admin: ReturnType<typeof getAdminClient>, user: { id: string; email?: string | null; created_at?: string; user_metadata?: Record<string, unknown> }) {
  return {
    id: user.id,
    email: user.email,
    created_at: user.created_at,
    metadata: user.user_metadata ?? {},
  };
}

async function fetchOwned(
  admin: ReturnType<typeof getAdminClient>,
  table: string,
  column: string,
  userId: string
): Promise<unknown[]> {
  if (!admin) return [];
  const { data } = await admin
    .from(table as never)
    .select("*" as never)
    .eq(column as never, userId);
  return (data as unknown as unknown[]) ?? [];
}

type IdentityExport = {
  did: string;
  method: string;
  chain_id: number | null;
  address: string | null;
  public_key: string | null;
  is_primary: boolean;
  verified_at: string | null;
};

async function fetchIdentities(
  admin: ReturnType<typeof getAdminClient>,
  userId: string
): Promise<IdentityExport[]> {
  if (!admin) return [];
  const { data } = await admin
    .from("user_identities" as never)
    .select("did, method, chain_id, address, public_key, is_primary, verified_at")
    .eq("user_id" as never, userId);
  return (data as unknown as IdentityExport[]) ?? [];
}