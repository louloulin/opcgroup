/**
 * GET /api/v1/agents/[id]/reputation
 *
 * Public read of agent_reputation_v1 view. Returns score + components +
 * badges. Cached for 5 minutes with stale-while-revalidate 15 minutes.
 *
 * Note: the [id] path param is the agent slug (matches opc_agents.slug).
 */
import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { logError } from "@/lib/observability/log";

export const dynamic = "force-dynamic";

type RouteParams = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: RouteParams) {
  const { id } = await ctx.params;
  const admin = getAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "service_unavailable" }, { status: 503 });
  }
  const { data, error } = await admin
    .from("agent_reputation_v1" as never)
    .select("agent_slug, score, badges, paid_invoice_count, on_time_rate, net_thumbs, did_age_days, disputes_total, disputes_90d, computed_at" as never)
    .eq("agent_slug" as never, id as never)
    .maybeSingle();
  if (error) {
    logError("agents/reputation", error, { slug: id });
    return NextResponse.json({ error: "lookup_failed" }, { status: 502 });
  }
  if (!data) {
    return NextResponse.json({ error: "agent_not_found", slug: id }, { status: 404 });
  }
  return NextResponse.json(
    { ok: true, version: "v1", agent_id: id, ...(data as Record<string, unknown>) },
    {
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=900",
      },
    },
  );
}