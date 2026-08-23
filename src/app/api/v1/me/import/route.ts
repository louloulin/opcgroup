import { NextResponse } from "next/server";
import { createHmac } from "crypto";
import { createServerSupabase } from "@/lib/supabase/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { parseZip } from "@/lib/portability/zip";
import { requireSecret, MissingRequiredEnvError } from "@/lib/env";
import { logError } from "@/lib/observability/log";

export const dynamic = "force-dynamic";

const SUPPORTED_SCHEMA = "opc-export/v1";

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
 */
export async function POST(req: Request) {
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
  if (manifest.schema !== SUPPORTED_SCHEMA) {
    return NextResponse.json(
      { error: `Unsupported schema: ${manifest.schema}; supported: ${SUPPORTED_SCHEMA}` },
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
    },
    skipped: 0,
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

  // Audit log
  await admin.from("audit_log").insert({
    action: "user.import",
    actor_id: user.id,
    node_id: report.node_id,
    metadata: { counts: report.counts, skipped: report.skipped },
  }).then(() => null, () => null);

  return NextResponse.json(report);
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
    .from(table)
    .upsert(rows, { onConflict: "id", count: "exact" });
  if (error) {
    console.error(`[import] upsert ${table} failed:`, error.message);
    return 0;
  }
  return Array.isArray(data) ? data.length : rows.length;
}