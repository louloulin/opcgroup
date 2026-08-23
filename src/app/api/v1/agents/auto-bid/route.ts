import { NextResponse } from "next/server";
import { runAutoBid } from "@/lib/agent/tools/auto-bid";
import { requireUser } from "@/lib/auth/guard";
import { recordAudit } from "@/lib/audit/record";
import { logError } from "@/lib/observability/log";
import { rateLimitResponse } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

/**
 * POST /api/v1/agents/auto-bid
 * Trigger auto-bid for an agent against a listing on behalf of the caller.
 *
 * Body:
 *   - listing_id (required)
 *   - agent_id (required)
 *   - agent_name (optional, default "OPC Auto-Bid Agent")
 *   - capabilities (array of strings)
 *   - min_price_cents (default 1000)
 *   - trust_score (0-5, default 3.0)
 */
export async function POST(req: Request) {
  const limited = rateLimitResponse(req);
  if (limited) return limited as NextResponse;
  const guard = await requireUser(req);
  if (guard instanceof NextResponse) return guard;

  let body: Record<string, unknown>;
  try { body = await req.json(); }
  catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const { listing_id, agent_id, agent_name, capabilities, min_price_cents, trust_score } = body;

  if (!listing_id || typeof listing_id !== "string") {
    return NextResponse.json({ error: "listing_id required" }, { status: 400 });
  }
  if (!agent_id || typeof agent_id !== "string") {
    return NextResponse.json({ error: "agent_id required" }, { status: 400 });
  }

  try {
    const result = await runAutoBid({
      listing_id,
      agent_id,
      agent_name: typeof agent_name === "string" ? agent_name : "OPC Auto-Bid Agent",
      capabilities: Array.isArray(capabilities) ? capabilities.filter((c) => typeof c === "string") : [],
      min_price_cents: typeof min_price_cents === "number" ? min_price_cents : 1000,
      trust_score: typeof trust_score === "number" ? trust_score : 3.0,
    });

    await recordAudit({
      subjectKind: "user",
      subjectId: guard.id,
      action: "agent.auto_bid",
      targetKind: "marketplace_listing",
      targetId: listing_id,
      metadata: { agent_id, submitted: result.submitted },
      req,
    });

    return NextResponse.json(result, { status: result.submitted ? 201 : 200 });
  } catch (e) {
    logError("agents/auto-bid", e, { listing_id, agent_id });
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
