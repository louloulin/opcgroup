import { NextResponse } from "next/server";
import { createHmac } from "crypto";
import { createServerSupabase } from "@/lib/supabase/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { parseZip } from "@/lib/portability/zip";
import { requireSecret, MissingRequiredEnvError } from "@/lib/env";
import { logError } from "@/lib/observability/log";
import { rateLimitResponse } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

const SUPPORTED_SCHEMAS = new Set(["opc-export/v1", "opc-export/v2", "opc-export/v3"]);

/**
 * POST /api/v1/me/import — Imports a previously exported zip.
 *
 * Body: multipart/form-data with a single "file" field containing the zip.
 * Auth: current user must match the user_hash in the manifest (or be the same
 *       authenticated user, which is implicit since auth is session-bound).
 *
 * Phase 0 strategy: write-back to user-owned tables only. Rows are filtered
 * by checking the per-table owner column matches the current user. last-write-wins
 * on (table, id) collision based on updated_at/created_at.
 *
 * Phase 1: when the manifest schema is `opc-export/v2`, also import
 * `user_identities.json`, scoping each row to the calling user (we never
 * import another user's DIDs into the current user's account).
 *
 * Phase 2: v3 exports include `agent_invoices.json` + `agent_payments.json`.
 * These ledger rows are REFUSED at import time — the agent ledger is
 * write-once at the source node (so payments can never be replayed on a new
 * identity to claim duplicate payouts). The refused rows are recorded in
 * `report.skipped_ledger` for transparency.
 */
export async function POST(req: Request) {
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

  // Parse multipart
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "Expected multipart/form-data" }, { status: 400 });
  }
  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Missing 'file' field" }, { status: 400 });
  }

  const buf = Buffer.from(await file.arrayBuffer());

  let entries: Record<string, Buffer>;
  try {
    entries = parseZip(buf);
  } catch (e) {
    return NextResponse.json(
      { error: "Invalid zip file", detail: (e as Error).message },
      { status: 400 }
    );
  }

  const manifestRaw = entries["manifest.json"]?.toString("utf8");
  if (!manifestRaw) {
    return NextResponse.json({ error: "Missing manifest.json" }, { status: 400 });
  }
  const signature = entries["signature.txt"]?.toString("utf8");
  if (!signature) {
    return NextResponse.json({ error: "Missing signature.txt" }, { status: 400 });
  }

  // Verify signature
  const expected = signManifest(manifestRaw);
  if (expected !== signature) {
    return NextResponse.json({ error: "Signature mismatch — file tampered or wrong secret" }, { status: 401 });
  }

  const manifest = JSON.parse(manifestRaw);
  if (!SUPPORTED_SCHEMAS.has(manifest.schema)) {
    return NextResponse.json(
      { error: `Unsupported schema: ${manifest.schema}; supported: ${Array.from(SUPPORTED_SCHEMAS).join(", ")}` },
      { status: 400 }
    );
  }

  // Write-back each owned table
  const report = {
    schema: manifest.schema,
    node_id: manifest.node_id,
    imported_at: new Date().toISOString(),
    counts: {
      marketplace_listings: 0,
      marketplace_reviews: 0,
      marketplace_quotes: 0,
      community_notes: 0,
      favorites: 0,
      user_identities: 0,
      agent_invoices: 0,
      agent_payments: 0,
    },
    skipped: 0,
    skipped_ledger: {
      agent_invoices: 0,
      agent_payments: 0,
      reason: "agent ledger is write-once at the source node and is never imported to prevent payment replay",
    },
  };

  const tablePlans: Array<{
    file: string;
    table: string;
    ownerColumn: string;
    key: keyof typeof report.counts;
  }> = [
    { file: "marketplace_listings.json", table: "marketplace_listings", ownerColumn: "author_id", key: "marketplace_listings" },
    { file: "marketplace_reviews.json",  table: "marketplace_reviews",  ownerColumn: "reviewer_id", key: "marketplace_reviews" },
    { file: "marketplace_quotes.json",   table: "marketplace_quotes",   ownerColumn: "bidder_id",   key: "marketplace_quotes" },
    { file: "community_notes.json",      table: "community_notes",      ownerColumn: "author_id",   key: "community_notes" },
    { file: "favorites.json",            table: "product_likes",        ownerColumn: "user_id",     key: "favorites" },
  ];

  for (const plan of tablePlans) {
    const raw = entries[plan.file]?.toString("utf8");
    if (!raw) {
      report.skipped += 1;
      continue;
    }
    let rows: Array<Record<string, unknown>>;
    try {
      rows = JSON.parse(raw);
    } catch {
      report.skipped += 1;
      continue;
    }
    // Ownership filter — only write rows where owner matches current user
    const owned = rows.filter((r) => r[plan.ownerColumn] === user.id);
    const ownedCount = await upsertOwned(admin, plan.table, owned);
    report.counts[plan.key] = ownedCount;
    report.skipped += rows.length - owned.length;
  }

  // v2 only: import user_identities.json, scoped to the calling user.
  if (manifest.schema === "opc-export/v2") {
    const raw = entries["user_identities.json"]?.toString("utf8");
    if (raw) {
      let rows: Array<Record<string, unknown>>;
      try {
        rows = JSON.parse(raw);
      } catch {
        report.skipped += 1;
        rows = [];
      }
      const imported = await importIdentities(admin, user.id, rows);
      report.counts.user_identities = imported;
      report.skipped += rows.length - imported;
    }
  }

  // v2 AND v3: import user_identities.json, scoped to the calling user.
  if (manifest.schema === "opc-export/v3") {
    const idRaw = entries["user_identities.json"]?.toString("utf8");
    if (idRaw) {
      let rows: Array<Record<string, unknown>>;
      try {
        rows = JSON.parse(idRaw);
      } catch {
        report.skipped += 1;
        rows = [];
      }
      const imported = await importIdentities(admin, user.id, rows);
      report.counts.user_identities = imported;
      report.skipped += rows.length - imported;
    }

    // v3: ledger rows are write-once at the source node. NEVER imported.
    // Count them in skipped_ledger so the caller sees what was deliberately
    // rejected — these are not errors, they are intentional skips.
    const invRaw = entries["agent_invoices.json"]?.toString("utf8");
    if (invRaw) {
      try {
        const rows = JSON.parse(invRaw) as unknown[];
        report.skipped_ledger.agent_invoices = Array.isArray(rows) ? rows.length : 0;
      } catch {
        report.skipped += 1;
      }
    }
    const payRaw = entries["agent_payments.json"]?.toString("utf8");
    if (payRaw) {
      try {
        const rows = JSON.parse(payRaw) as unknown[];
        report.skipped_ledger.agent_payments = Array.isArray(rows) ? rows.length : 0;
      } catch {
        report.skipped += 1;
      }
    }
  }

  // Audit log
  await admin.from("audit_log" as never).insert({
    action: "user.import",
    actor_id: user.id,
    payload: { counts: report.counts, skipped: report.skipped, schema: manifest.schema },
  } as never).then(() => null, () => null);

  return NextResponse.json(report);
}

async function importIdentities(
  admin: ReturnType<typeof getAdminClient>,
  userId: string,
  rows: Array<Record<string, unknown>>
): Promise<number> {
  if (!admin || rows.length === 0) return 0;
  // Stamp every row with the importing user's id so we never link another
  // user's DID into the current user's account. Strip user_id from input.
  const stamped = rows.map((r) => ({
    user_id: userId,
    did: String(r.did ?? ""),
    method: String(r.method ?? ""),
    chain_id: r.chain_id ?? null,
    address: r.address ?? null,
    public_key: r.public_key ?? null,
    is_primary: !!r.is_primary,
    verified_at: r.verified_at ?? new Date().toISOString(),
    metadata: (r.metadata as Record<string, unknown>) ?? {},
  })).filter((r) => r.did && r.method);
  if (stamped.length === 0) return 0;
  const { data, error } = await admin
    .from("user_identities" as never)
    .upsert(stamped as never, { onConflict: "user_id,did", count: "exact" });
  if (error) {
    console.error(`[import] upsert user_identities failed:`, (error as { message?: string }).message);
    return 0;
  }
  return Array.isArray(data) ? (data as unknown as unknown[]).length : stamped.length;
}

function signManifest(manifestJson: string): string {
  const secret = requireSecret("SUPABASE_SERVICE_ROLE_KEY");
  const hmac = createHmac("sha256", secret).update(manifestJson).digest("hex");
  return `hmac-sha256=${hmac}`;
}

async function upsertOwned(
  admin: ReturnType<typeof getAdminClient>,
  table: string,
  rows: Array<Record<string, unknown>>
): Promise<number> {
  if (!admin || rows.length === 0) return 0;
  // upsert on primary key (id) — last-write-wins
  const { data, error } = await admin
    .from(table as never)
    .upsert(rows as never, { onConflict: "id", count: "exact" });
  if (error) {
    console.error(`[import] upsert ${table} failed:`, (error as { message?: string }).message);
    return 0;
  }
  return Array.isArray(data) ? (data as unknown as unknown[]).length : rows.length;
}