import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/**
 * GET /api/v1/marketplace/listings/[id]
 * Single listing + recent quotes (for detail page).
 */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const sb = getAdminClient();
  if (!sb) return NextResponse.json({ error: "supabase_not_configured" }, { status: 503 });

  const { data: listing, error } = await sb
    .from("marketplace_listings")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !listing) {
    return NextResponse.json({ error: error?.message ?? "not_found" }, { status: 404 });
  }

  const { data: quotes } = await sb
    .from("marketplace_quotes")
    .select("*")
    .eq("listing_id", id)
    .order("trust_score", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(20);

  return NextResponse.json({ listing, quotes: quotes ?? [] });
}
