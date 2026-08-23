import { NextRequest, NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/**
 * GET /api/v1/model-catalog — Public AI model catalog (对齐 opcquan.com /models)
 *
 * Returns 18+ models with category, pricing, capabilities, domestic flag.
 * Query params:
 *   - category: text | image | voice | embedding | multimodal
 *   - domestic: "true" to filter CN-only
 *   - hot: "true" to filter homepage hot picks
 */
export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const category = url.searchParams.get("category");
  const domestic = url.searchParams.get("domestic");
  const hot = url.searchParams.get("hot");
  const limit = Math.min(parseInt(url.searchParams.get("limit") || "50", 10), 200);

  const admin = getAdminClient();
  if (!admin) return NextResponse.json({ models: [], total: 0, fallback: true });

  let q = admin
    .from("model_catalog")
    .select("id, name, provider, category, input_price, output_price, context_window, multimodal, domestic, capabilities, url, description, hot, sort_order")
    .eq("enabled", true)
    .order("sort_order", { ascending: true })
    .limit(limit);

  if (category) q = q.eq("category", category);
  if (domestic === "true") q = q.eq("domestic", true);
  if (hot === "true") q = q.eq("hot", true);

  const { data, error } = await q;
  if (error) return NextResponse.json({ models: [], total: 0, error: error.message }, { status: 500 });

  return NextResponse.json({ models: data ?? [], total: data?.length ?? 0 });
}
