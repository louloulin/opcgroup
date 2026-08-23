import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/**
 * GET /api/v1/activity — Recent AI Agent activity (crawls + reviews).
 *
 * Returns the last N extracted_items with timestamps, types, and status,
 * suitable for the homepage "live activity feed" component.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const limit = Math.min(parseInt(url.searchParams.get("limit") || "12", 10), 50);

  const admin = getAdminClient();
  if (!admin) return NextResponse.json({ items: [] });

  const { data } = await admin
    .from("extracted_items")
    .select("id, target_type, status, created_at, source_post_id")
    .order("created_at", { ascending: false })
    .limit(limit);

  const items = (data ?? []).map((r) => ({
    id: r.id,
    type: r.target_type,
    status: r.status,
    at: r.created_at,
    delta: secondsAgo(r.created_at),
  }));

  return NextResponse.json({ items });
}

function secondsAgo(iso: string): number {
  const then = new Date(iso).getTime();
  const now = Date.now();
  return Math.max(0, Math.floor((now - then) / 1000));
}
