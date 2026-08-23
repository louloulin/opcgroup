/**
 * POST /api/admin/agent/run
 *
 * On-demand agent trigger. Admin-only.
 * Runs the orchestrator for all enabled sources or a specific sourceId.
 * Returns run results as JSON.
 *
 * Pre-check: if no real model is configured, return 503 with actionable
 * hint. Prevents admin from seeing a 200 + zero-persisted "success" that
 * is actually a no-op.
 */
import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { requireUser } from "@/lib/auth/server";
import { runAgent } from "@/lib/agent/orchestrator";
import {
  isNoRealModel,
  resolveMastraModel,
} from "@/mastra/model-resolver-db";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser("editor");
  } catch {
    return NextResponse.json({ error: "not_authorized" }, { status: 403 });
  }

  // Pre-check: refuse to start a no-op run.
  const modelProbe = await resolveMastraModel();
  if (isNoRealModel(modelProbe)) {
    return NextResponse.json(
      {
        ok: false,
        error: "no_real_model_configured",
        hint: "在 /admin/models 配置真实 API key 并设为默认",
      },
      { status: 503 },
    );
  }

  const body = (await req.json().catch(() => ({}))) as {
    sourceId?: string;
    concurrency?: number;
  };
  try {
    // Clamp concurrency to a sane range so callers can't accidentally DoS the
    // orchestrator or hit Vercel's 120s serverless ceiling. 1 = serial fallback,
    // 16 = hard ceiling (8 sources * 2x headroom).
    const concurrency = Math.max(
      1,
      Math.min(16, Math.floor(body.concurrency ?? 8)),
    );
    const results = await runAgent(body.sourceId, "manual", { concurrency });
    return NextResponse.json({
      ok: true,
      triggeredBy: "manual",
      sourceId: body.sourceId ?? null,
      results,
    });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : String(e) },
      { status: 500 }
    );
  }
}
