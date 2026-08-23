import { NextRequest, NextResponse } from "next/server";
import { requireUser, AuthError } from "@/lib/auth/server";
import { getAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const ALLOWED_TABLES = ["communities", "products", "news", "events", "tools", "venues", "radar_issues"];
const FIELDS_BY_TABLE: Record<string, string[]> = {
  communities: ["name", "city", "summary", "description", "address", "capacity", "image", "source", "tags"],
  products: ["name", "description", "author", "category", "image", "source"],
  news: ["title", "summary", "category", "date", "image", "source", "content"],
  events: ["name", "type", "city", "country", "date", "end_date", "url", "organizer", "description", "summary", "image", "source"],
  tools: ["name", "description", "url", "category", "pricing", "summary", "image", "source"],
  venues: ["name", "city", "country", "address", "type", "capacity", "price_range", "description", "url", "summary", "image", "source"],
  radar_issues: ["title", "date", "summary"],
};


/**
 * POST /api/admin/content/[table]/[_]  — create new row
 * Body: any subset of allowed fields (must include at least a primary identifier like "name"/"title")
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ table: string; id: string }> }
) {
  try {
    const user = await requireUser("editor");
    const { table } = await params;
    if (!ALLOWED_TABLES.includes(table)) return NextResponse.json({ error: "invalid_table" }, { status: 400 });

    const body = await req.json().catch(() => ({})) as Record<string, unknown>;
    const allowedFields = FIELDS_BY_TABLE[table] || [];
    const insert: Record<string, unknown> = {};
    for (const key of allowedFields) {
      if (key in body && body[key] !== "" && body[key] != null) insert[key] = body[key];
    }

    const primaryKey = table === "news" || table === "radar_issues" ? "title" : "name";
    if (!insert[primaryKey]) {
      return NextResponse.json({ error: `missing_required: ${primaryKey}` }, { status: 400 });
    }

    const baseSlug = String(insert[primaryKey] ?? "")
      .toLowerCase()
      .replace(/[^\w\u4e00-\u9fff]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80);
    insert.slug = baseSlug || `item-${Date.now().toString(36)}`;

    const admin = getAdminClient();
    if (!admin) return NextResponse.json({ error: "service_role_missing" }, { status: 503 });

    const { data, error } = await (admin.from(table as never) as any).insert(insert).select("id,slug").single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    await (admin.from("audit_log") as any).insert({ actor: user.id, action: "insert", target_table: table, target_id: data.id, payload: { insert } });
    return NextResponse.json({ ok: true, id: data.id, slug: data.slug });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.reason }, { status: 403 });
    return NextResponse.json({ error: e instanceof Error ? e.message : "unknown" }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ table: string; id: string }> }
) {
  try {
    const user = await requireUser("editor");
    const { table, id } = await params;
    if (!ALLOWED_TABLES.includes(table)) return NextResponse.json({ error: "invalid_table" }, { status: 400 });

    const body = await req.json().catch(() => ({})) as Record<string, unknown>;
    const allowedFields = FIELDS_BY_TABLE[table] || [];
    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
    for (const key of allowedFields) {
      if (key in body) updates[key] = body[key];
    }

    const admin = getAdminClient();
    if (!admin) return NextResponse.json({ error: "service_role_missing" }, { status: 503 });

    const { data, error } = await (admin.from(table as never) as any).update(updates).eq("id", id).select("id").single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    await (admin.from("audit_log") as any).insert({ actor: user.id, action: "update", target_table: table, target_id: id, payload: { updates } });
    return NextResponse.json({ ok: true, id: data.id });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.reason }, { status: 403 });
    return NextResponse.json({ error: e instanceof Error ? e.message : "unknown" }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ table: string; id: string }> }
) {
  try {
    const user = await requireUser("admin");
    const { table, id } = await params;
    if (!ALLOWED_TABLES.includes(table)) return NextResponse.json({ error: "invalid_table" }, { status: 400 });

    const admin = getAdminClient();
    if (!admin) return NextResponse.json({ error: "service_role_missing" }, { status: 503 });

    const { error } = await (admin.from(table as never) as any).delete().eq("id", id);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    await (admin.from("audit_log") as any).insert({ actor: user.id, action: "delete", target_table: table, target_id: id });
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.reason }, { status: 403 });
    return NextResponse.json({ error: e instanceof Error ? e.message : "unknown" }, { status: 500 });
  }
}
