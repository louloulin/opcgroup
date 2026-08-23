/**
 * GET /api/cron/sync — Vercel Cron entry point.
 *
 * Vercel cron jobs send a GET request at the scheduled time. When the
 * `CRON_SECRET` env var is set, Vercel automatically includes
 * `Authorization: Bearer <CRON_SECRET>` in the request — we verify that
 * here to prevent random external callers from triggering expensive
 * crawls.
 *
 * What it does:
 *   0. Pre-check: if no real model is configured (DB default is placeholder
 *      AND no env fallback), write a single agent_runs row tagged
 *      `last_error="no_real_model_configured"` and return 503. Stops
 *      silent env-fallback when admin hasn't actually configured a key.
 *   1. Run `runAgent()` for ALL enabled data_sources (orchestrator handles
 *      opcquan + RSS + JSON + scrape + url-quote + flight).
 *   2. Write an audit row to agent_runs so admin/activity can see it.
 *      (source_id = null since this run spans many sources.)
 *
 * Auth: CRON_SECRET bearer OR x-cron-secret header (for manual triggers).
 */
import { NextRequest, NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { runAgent } from "@/lib/agent/orchestrator";
import {
  isNoRealModel,
  resolveMastraModel,
} from "@/mastra/model-resolver-db";

export const dynamic = "force-dynamic";
export const maxDuration = 300; // 5 min — enough for full sync

function checkAuth(req: NextRequest): { ok: true } | { ok: false; reason: string } {
  const cronSecret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization");
  const xSecret = req.headers.get("x-cron-secret");
  if (cronSecret && auth === `Bearer ${cronSecret}`) return { ok: true };
  if (cronSecret && xSecret === cronSecret) return { ok: true };
  // Allow Vercel's own cron invocation without CRON_SECRET set (e.g. preview)
  if (!cronSecret && req.headers.get("user-agent")?.startsWith("Vercel")) return { ok: true };
  return { ok: false, reason: "unauthorized" };
}

export async function GET(req: NextRequest) {
  const auth = checkAuth(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.reason }, { status: 401 });
  }

  const admin = getAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "service_role_missing" }, { status: 503 });
  }

  const startedAt = Date.now();

  // Pre-check: no real model → write a visible audit row, do not silently
  // fall through to a no-op orchestrator. Pairs with the 2.1 design decision.
  const modelProbe = await resolveMastraModel();
  if (isNoRealModel(modelProbe)) {
    try {
      await admin.from("agent_runs").insert({
        source_id: null,
        status: "failed",
        started_at: new Date(startedAt).toISOString(),
        finished_at: new Date().toISOString(),
        duration_ms: Date.now() - startedAt,
        items_fetched: 0,
        items_persisted: 0,
        items_deduped: 0,
        llm_provider: "none",
        last_error: "no_real_model_configured" as never,
      });
    } catch (e) {
      console.error("[cron/sync] failed to write no_real_model audit", e);
    }
    return NextResponse.json(
      { ok: false, error: "no_real_model_configured", hint: "在 /admin/models 配置真实 API key 并设为默认" },
      { status: 503 },
    );
  }

  const summary: Record<string, unknown> = {};

  // Phase 1: orchestrator over all enabled sources
  try {
    const results = await runAgent(undefined, "cron");
    summary.agent_run = {
      count: results.length,
      ok: results.every((r) => r.ok),
      total_fetched: results.reduce((s, r) => s + r.fetched, 0),
      total_persisted: results.reduce((s, r) => s + r.persisted, 0),
      total_deduped: results.reduce((s, r) => s + r.deduped, 0),
    };
  } catch (e) {
    summary.agent_run = { error: e instanceof Error ? e.message : String(e) };
  }

  // Phase 2: write a cron audit row so admin/activity can see it.
  // source_id is null because this run spans many sources; /admin/runs
  // renders such rows as "全量同步 (cron)".
  try {
    await admin.from("agent_runs").insert({
      source_id: null,
      status: "success",
      started_at: new Date(startedAt).toISOString(),
      finished_at: new Date().toISOString(),
      duration_ms: Date.now() - startedAt,
      items_fetched: (summary.agent_run as { total_fetched?: number })?.total_fetched ?? 0,
      items_persisted: (summary.agent_run as { total_persisted?: number })?.total_persisted ?? 0,
      items_deduped: (summary.agent_run as { total_deduped?: number })?.total_deduped ?? 0,
      llm_provider: "cron",
    });
  } catch (e) {
    // audit is best-effort; surface to logs so silent failures are diagnosable
    console.error("[cron/sync] failed to insert audit row", e);
  }

  return NextResponse.json({
    ok: true,
    duration_ms: Date.now() - startedAt,
    ...summary,
  });
}
