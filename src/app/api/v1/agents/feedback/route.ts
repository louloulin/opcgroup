/**
 * POST /api/v1/agents/feedback — record thumbs up/down on an agent output.
 *
 * Body: { output_id: string; vote: 1 | -1; comment?: string }
 *
 * Calls `opc_record_feedback` RPC (atomic upsert + tally adjustment + audit
 * row). 429 if over rate limit; 401 if not signed in; 400 on bad body.
 */
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/guard";
import { getAdminClient } from "@/lib/supabase/admin";
import { logError } from "@/lib/observability/log";
import { rateLimitResponse } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

type Body = { output_id?: unknown; vote?: unknown; comment?: unknown };

export async function POST(req: Request): Promise<NextResponse> {
  const limited = rateLimitResponse(req);
  if (limited) return limited as NextResponse;
  const guard = await requireUser(req);
  if (guard instanceof NextResponse) return guard;

  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const outputId = typeof body.output_id === "string" ? body.output_id : null;
  const voteNum = typeof body.vote === "number" ? body.vote : Number(body.vote);
  if (!outputId || (voteNum !== 1 && voteNum !== -1)) {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }
  const comment =
    typeof body.comment === "string" && body.comment.trim().length > 0
      ? body.comment.trim().slice(0, 500)
      : null;

  const admin = getAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "service_unavailable" }, { status: 503 });
  }

  const { data, error } = await admin.rpc("opc_record_feedback" as never, {
    p_output_id: outputId,
    p_vote: voteNum,
    p_comment: comment,
  } as never);
  if (error) {
    logError("agents/feedback", error, { outputId, vote: voteNum });
    return NextResponse.json({ error: "rpc_failed" }, { status: 502 });
  }
  return NextResponse.json({ ok: true, result: data });
}