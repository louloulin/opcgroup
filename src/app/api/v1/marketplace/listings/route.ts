import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { requireUser } from "@/lib/auth/guard";
import { recordAudit } from "@/lib/audit/record";
import { likePattern } from "@/lib/supabase/escape";

export const dynamic = "force-dynamic";

/**
 * GET /api/v1/marketplace/listings
 *
 * List marketplace listings (demand + service).
 * Public read (anon + authenticated).
 *
 * Query params:
 *   - kind: "demand" | "service"
 *   - status: "open" | "in_progress" | "completed" | ...
 *   - category: filter by category
 *   - search: full-text search in title/description
 *   - limit: 1-100 (default 20)
 *   - offset: pagination
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const kind = url.searchParams.get("kind");
  const status = url.searchParams.get("status") ?? "open";
  const category = url.searchParams.get("category");
  const search = url.searchParams.get("search");
  const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit")) || 20));
  const offset = Math.max(0, Number(url.searchParams.get("offset")) || 0);

  const sb = getAdminClient();
  if (!sb) {
    return NextResponse.json(
      { error: "supabase_not_configured" },
      { status: 503 }
    );
  }

  let query = sb
    .from("marketplace_listings")
    .select("*")
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (kind) query = query.eq("kind", kind);
  if (status) query = query.eq("status", status);
  if (category) query = query.eq("category", category);
  if (search) {
    const pattern = likePattern(search, "contains");
    query = query.or(`title.ilike.${pattern},description.ilike.${pattern}`);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    listings: data ?? [],
    pagination: { limit, offset, has_more: (data?.length ?? 0) === limit },
  });
}

/**
 * POST /api/v1/marketplace/listings
 *
 * Create a new listing (demand or service).
 * Auth required (uses author_id from session, or anon for trial).
 */
export async function POST(req: Request) {
  const guard = await requireUser(req);
  if (guard instanceof NextResponse) return guard;

  const sb = getAdminClient();
  if (!sb) {
    return NextResponse.json({ error: "supabase_not_configured" }, { status: 503 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const { kind, title, description, budget_cents, currency, category, tags,
    agent_required, human_required, deadline } = body;

  if (!kind || (kind !== "demand" && kind !== "service")) {
    return NextResponse.json({ error: "kind must be 'demand' or 'service'" }, { status: 400 });
  }
  if (!title || typeof title !== "string" || title.length < 5) {
    return NextResponse.json({ error: "title required, min 5 chars" }, { status: 400 });
  }
  if (!description || typeof description !== "string" || description.length < 10) {
    return NextResponse.json({ error: "description required, min 10 chars" }, { status: 400 });
  }

  const row = {
    kind,
    title,
    description,
    budget_cents: Number(budget_cents) || 0,
    currency: typeof currency === "string" ? currency : "CNY",
    category: typeof category === "string" ? category : null,
    tags: Array.isArray(tags) ? tags.filter((t) => typeof t === "string") : [],
    author_id: guard.id,
    agent_required: Boolean(agent_required),
    human_required: Boolean(human_required),
    deadline: typeof deadline === "string" ? deadline : null,
    status: "open",
  };

  const { data, error } = await sb
    .from("marketplace_listings")
    .insert(row)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await recordAudit({
    subjectKind: "user",
    subjectId: guard.id,
    action: "marketplace.create_listing",
    targetKind: "marketplace_listing",
    targetId: data.id,
    metadata: { kind, has_agent: Boolean(agent_required) },
    req,
  });

  return NextResponse.json({ listing: data }, { status: 201 });
}
