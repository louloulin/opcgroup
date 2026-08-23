/**
 * GET /api/admin/activity — recent admin activity feed (agent runs + review actions + model changes)
 */
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/server";
import { getAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try { await requireUser("viewer"); } catch { return NextResponse.json({ error: "not_authorized" }, { status: 403 }); }

  const admin = getAdminClient();
  if (!admin) return NextResponse.json({ items: [] });

  const limit = Math.min(Number(new URL(req.url).searchParams.get("limit")) || 20, 100);

  const [runs, audit] = await Promise.all([
    admin.from("agent_runs")
      .select("id,status,started_at,finished_at,items_fetched,items_persisted,items_deduped,duration_ms,llm_provider,source_id")
      .order("started_at", { ascending: false })
      .limit(limit),
    admin.from("audit_log")
      .select("id,action,target_type,target_id,payload,created_at,actor_id")
      .order("created_at", { ascending: false })
      .limit(limit),
  ]);

  type ActivityItem = { id: string; type: string; status: string; summary: string; detail: string; created_at: string };

  const items: ActivityItem[] = [];

  for (const r of (runs.data ?? [])) {
    items.push({
      id: r.id,
      type: "agent_run",
      status: r.status,
      summary: `Agent 运行 — ${r.llm_provider}`,
      detail: `${r.items_fetched ?? 0} 采集 · ${r.items_persisted ?? 0} 入库 · ${r.items_deduped ?? 0} 去重`,
      created_at: r.started_at,
    });
  }

  for (const a of (audit.data ?? [])) {
    items.push({
      id: a.id,
      type: a.action === "approve" ? "review" : a.action === "reject" ? "review" : "model_change",
      status: a.action,
      summary: `${a.action === "approve" ? "审核通过" : a.action === "reject" ? "审核拒绝" : "模型变更"} — ${a.target_type ?? "unknown"}`,
      detail: `target: ${a.target_id?.slice(0, 8) ?? "—"} · ${(a.payload as Record<string, unknown>)?.reason ?? ""}`,
      created_at: a.created_at ?? new Date().toISOString(),
    });
  }

  // Sort by created_at descending
  items.sort((a, b) => b.created_at.localeCompare(a.created_at));
  items.splice(limit);

  return NextResponse.json({ items });
}
