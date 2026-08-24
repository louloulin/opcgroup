import { NextResponse } from "next/server";
import { createHmac } from "crypto";
import { createServerSupabase } from "@/lib/supabase/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { buildZip } from "@/lib/portability/zip";
import { requireSecret, MissingRequiredEnvError } from "@/lib/env";
import { rateLimitResponse } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

const EXPORT_SCHEMA_V1 = "opc-export/v1";
const EXPORT_SCHEMA_V2 = "opc-export/v2";
const EXPORT_SCHEMA_V3 = "opc-export/v3";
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
 *   community_likes.json      — community_likes where user_id = user.id (D5 点赞)
 *   community_collections.json — community_collections where user_id = user.id (C6 收藏)
 *   followed_agents.json      — agent_followers where user_id = user.id (D10 关注)
 *   my_comments.json          — community_comments where author_id = user.id (D9 评论)
 *
 * Phase 0 (v1):  base export.
 * Phase 1 (v2):  adds user_identities.json when caller has any DID.
 * Phase 2 (v3):  adds agent_invoices.json + agent_payments.json (caller's
 *                own ledger rows only). Triggered when caller has ≥1 invoice
 *                or ≥1 payment record (avoids writing empty files).
 *
 * v1/v2/v3 importers continue to work — they ignore the new files. The
 * social-loop files (community_likes/community_collections/followed_agents/
 * my_comments) are emitted unconditionally so v3 strictly satisfies C6.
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

  const [profileRow, listings, reviews, quotes, notes, favorites, identities, invoices, payments, socialLikes, socialCollections, followedAgents, myComments] = await Promise.all([
    fetchProfile(admin, user),
    fetchOwned(admin, "marketplace_listings", "author_id", user.id),
    fetchOwned(admin, "marketplace_reviews", "reviewer_id", user.id),
    fetchOwned(admin, "marketplace_quotes", "bidder_id", user.id),
    fetchOwned(admin, "community_notes", "author_id", user.id),
    fetchOwned(admin, "product_likes", "user_id", user.id),
    fetchIdentities(admin, user.id),
    fetchInvoices(admin, user.id),
    fetchPayments(admin, user.id),
    fetchOwned(admin, "community_likes", "user_id", user.id),
    fetchOwned(admin, "community_collections", "user_id", user.id),
    fetchOwned(admin, "agent_followers", "user_id", user.id),
    fetchOwned(admin, "community_comments", "author_id", user.id),
  ]);

  // Schema ladder: v3 > v2 > v1. Bump only when there's something new to write.
  let schema = EXPORT_SCHEMA_V1;
  if (identities.length > 0) schema = EXPORT_SCHEMA_V2;
  if (invoices.length > 0 || payments.length > 0) schema = EXPORT_SCHEMA_V3;

  const contents: string[] = [
    "manifest.json",
    "signature.txt",
    "profile.json",
    "marketplace_listings.json",
    "marketplace_reviews.json",
    "marketplace_quotes.json",
    "community_notes.json",
    "favorites.json",
    "community_likes.json",
    "community_collections.json",
    "followed_agents.json",
    "my_comments.json",
  ];
  if (schema === EXPORT_SCHEMA_V2 || schema === EXPORT_SCHEMA_V3) {
    contents.push("user_identities.json");
  }
  if (schema === EXPORT_SCHEMA_V3) {
    contents.push("agent_invoices.json");
    contents.push("agent_payments.json");
  }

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
      agent_invoices: invoices.length,
      agent_payments: payments.length,
      community_likes: socialLikes.length,
      community_collections: socialCollections.length,
      followed_agents: followedAgents.length,
      my_comments: myComments.length,
    },
    contents,
  };

  const manifestJson = JSON.stringify(manifest, null, 2);
  const signature = signManifest(manifestJson);

  const files: Record<string, string> = {
    "manifest.json": manifestJson,
    "signature.txt": signature,
    "profile.json": JSON.stringify(profileRow, null, 2),
    "marketplace_listings.json": JSON.stringify(listings, null, 2),
    "marketplace_reviews.json": JSON.stringify(reviews, null, 2),
    "marketplace_quotes.json": JSON.stringify(quotes, null, 2),
    "community_notes.json": JSON.stringify(notes, null, 2),
    "favorites.json": JSON.stringify(favorites, null, 2),
    "community_likes.json": JSON.stringify(socialLikes, null, 2),
    "community_collections.json": JSON.stringify(socialCollections, null, 2),
    "followed_agents.json": JSON.stringify(followedAgents, null, 2),
    "my_comments.json": JSON.stringify(myComments, null, 2),
  };
  if (schema === EXPORT_SCHEMA_V2 || schema === EXPORT_SCHEMA_V3) {
    files["user_identities.json"] = JSON.stringify(identities, null, 2);
  }
  if (schema === EXPORT_SCHEMA_V3) {
    files["agent_invoices.json"] = JSON.stringify(invoices, null, 2);
    files["agent_payments.json"] = JSON.stringify(payments, null, 2);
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

type InvoiceExport = {
  id: string;
  agent_id: string;
  payer_id: string;
  amount_cents: number;
  currency: string;
  status: string;
  description: string | null;
  due_at: string | null;
  issued_at: string | null;
  paid_at: string | null;
  voided_at: string | null;
  void_reason: string | null;
  created_at: string;
};

type PaymentExport = {
  id: string;
  invoice_id: string;
  method: string;
  external_ref: string;
  amount_cents: number;
  currency: string;
  status: string;
  recorded_at: string;
};

/**
 * Phase 2 — fetch invoices where the caller is the payer. Restrict columns
 * so the export stays small and avoids leaking server-internal fields.
 */
async function fetchInvoices(
  admin: ReturnType<typeof getAdminClient>,
  userId: string
): Promise<InvoiceExport[]> {
  if (!admin) return [];
  const { data } = await admin
    .from("opc_agent_invoices" as never)
    .select(
      "id, agent_id, payer_id, amount_cents, currency, status, description, due_at, issued_at, paid_at, voided_at, void_reason, created_at",
    )
    .eq("payer_id" as never, userId);
  return (data as unknown as InvoiceExport[]) ?? [];
}

/**
 * Phase 2 — fetch payments linked to caller's invoices. Two-step: pull
 * invoice ids first, then payments (avoids needing a non-existent join
 * column path). Falls back to [] when the caller has no invoices.
 */
async function fetchPayments(
  admin: ReturnType<typeof getAdminClient>,
  userId: string
): Promise<PaymentExport[]> {
  if (!admin) return [];
  const { data: invs } = await admin
    .from("opc_agent_invoices" as never)
    .select("id")
    .eq("payer_id" as never, userId);
  const invoiceIds = (invs as { id: string }[] | null)?.map((r) => r.id) ?? [];
  if (invoiceIds.length === 0) return [];
  const { data: pays } = await admin
    .from("opc_agent_payments" as never)
    .select("id, invoice_id, method, external_ref, amount_cents, currency, status, recorded_at")
    .in("invoice_id" as never, invoiceIds);
  return (pays as unknown as PaymentExport[]) ?? [];
}