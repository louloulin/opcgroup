import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/**
 * /api/admin/agent/sources — returns every data_source plus rollup stats
 * for the right-hand "Agent 自学习监控" panel.
 *
 * Performance: all Supabase round-trips are fired in parallel via
 * Promise.all. The previous serial version took 5-7s (6 RTTs through
 * PostgREST auth + WAN). Parallel version: ~1-1.5s.
 */
export async function GET() {
  const admin = getAdminClient();
  if (!admin) return NextResponse.json({ sources: [], stats: {} });

  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const since7d = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();

  // Cast to bypass Supabase types for `agent_memory` (not in generated types).
  const mem = admin.from("agent_memory" as never);

  // 1) List of sources (small set, ~30 rows, full payload so client can render
  //    the source list + active-selector chips).
  // 2) Head-counts of enablement + last_run_status (3 RTTs).
  // 3) 24h item intake.
  // 4) 4× agent_memory rollups.
  const [sourcesRes, enabledRes, runningRes, failingRes, items24hRes, autoDisabledRes, keepRes, dedupeRes, dropRes] =
    await Promise.all([
      admin.from("data_sources").select("*").order("created_at", { ascending: false }),
      admin.from("data_sources").select("id", { count: "exact", head: true }).eq("enabled", true),
      admin.from("data_sources").select("id", { count: "exact", head: true }).eq("last_run_status", "running"),
      admin.from("data_sources").select("id", { count: "exact", head: true }).eq("last_run_status", "failed"),
      admin.from("extracted_items").select("id", { count: "exact", head: true }).gte("created_at", since),
      mem.select("id", { count: "exact", head: true }).eq("result_kind", "auto_disabled").gte("learned_at", since7d),
      mem.select("id", { count: "exact", head: true }).eq("result_kind", "curator_keep").gte("learned_at", since),
      mem.select("id", { count: "exact", head: true }).eq("result_kind", "curator_dedupe").gte("learned_at", since),
      mem.select("id", { count: "exact", head: true }).eq("result_kind", "curator_drop").gte("learned_at", since),
    ]);

  const sources = sourcesRes.data ?? [];
  // agent_memory may not exist yet on a fresh install; rollups default to 0
  // when the response carries a PostgREST error.
  const memErr = (r: { error: unknown }) => Boolean(r.error);

  return NextResponse.json({
    sources,
    stats: {
      totalSources: sources.length,
      enabledSources: enabledRes.count ?? 0,
      runningSources: runningRes.count ?? 0,
      failingSources: failingRes.count ?? 0,
      totalItems24h: items24hRes.count ?? 0,
      autoDisabled7d: memErr(autoDisabledRes) ? 0 : autoDisabledRes.count ?? 0,
      curatorKeep24h: memErr(keepRes) ? 0 : keepRes.count ?? 0,
      curatorDedupe24h: memErr(dedupeRes) ? 0 : dedupeRes.count ?? 0,
      curatorDrop24h: memErr(dropRes) ? 0 : dropRes.count ?? 0,
    },
  });
}
