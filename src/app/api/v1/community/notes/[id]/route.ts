import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/**
 * GET /api/v1/community/notes/[id]
 * Single note + view_count++.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const sb = getAdminClient();
  if (!sb) return NextResponse.json({ error: "supabase_not_configured" }, { status: 503 });

  const { data, error } = await sb
    .from("community_notes")
    .select("*")
    .eq("id", id)
    .single();
  if (error || !data) return NextResponse.json({ error: error?.message ?? "not_found" }, { status: 404 });

  // increment view_count (best-effort)
  sb.from("community_notes").update({ view_count: (data.view_count ?? 0) + 1 }).eq("id", id)
    .then(() => null)
    .catch(() => null);

  return NextResponse.json({ note: data });
}
