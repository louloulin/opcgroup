import { getAdminClient } from "@/lib/supabase/admin";
import { EmptyState } from "@/components/admin/empty-state";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Activity, CheckCircle2, XCircle, AlertCircle, Clock, Database, Timer } from "lucide-react";
import { RunsTimelineClient } from "@/components/admin/runs-timeline-client";
import type { AgentTimelinePoint } from "@/components/charts/agent-timeline-chart";

export const dynamic = "force-dynamic";

type AgentRun = {
  id: string;
  source_id: string;
  started_at: string;
  finished_at: string | null;
  status: string;
  items_fetched: number | null;
  items_persisted: number | null;
  items_deduped: number | null;
  items_truncated: number | null;
  duration_ms: number | null;
  error: string | null;
  llm_provider: string | null;
  data_sources: { name: string; kind: string; target_type: string } | { name: string; kind: string; target_type: string }[] | null;
};

async function loadRuns(filterSourceId: string | null): Promise<{
  runs: AgentRun[];
  sources: { id: string; name: string }[];
  stats: { total: number; successRate: number; avgDuration: number; totalPersisted: number };
  timeline: AgentTimelinePoint[];
}> {
  const admin = getAdminClient();
  if (!admin) return { runs: [], sources: [], stats: { total: 0, successRate: 0, avgDuration: 0, totalPersisted: 0 }, timeline: [] };

  let q = admin
    .from("agent_runs")
    .select("id,source_id,started_at,finished_at,status,items_fetched,items_persisted,items_deduped,items_truncated,duration_ms,error,llm_provider,data_sources(name,kind,target_type)")
    .order("started_at", { ascending: false })
    .limit(100);
  if (filterSourceId === "null") q = q.is("source_id", null);
  else if (filterSourceId) q = q.eq("source_id", filterSourceId);
  const { data } = await q;

  const { data: srcs } = await admin
    .from("data_sources")
    .select("id,name")
    .order("name");
  const runs = (data ?? []) as unknown as AgentRun[];

  // Compute last-7d stats
  const since = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
  const { data: recent } = await admin
    .from("agent_runs")
    .select("status,duration_ms,items_persisted,started_at")
    .gte("started_at", since)
    .order("started_at", { ascending: false });
  const rs = recent ?? [];
  const successCount = rs.filter((r) => r.status === "success" || r.status === "partial").length;
  const successRate = rs.length > 0 ? Math.round((successCount / rs.length) * 100) : 0;
  const avgDuration = rs.length > 0 ? Math.round(rs.reduce((s, r) => s + (r.duration_ms ?? 0), 0) / rs.length) : 0;
  const totalPersisted = rs.reduce((s, r) => s + (r.items_persisted ?? 0), 0);

  // Build timeline: group runs by date
  const dayMap = new Map<string, { success: number; failed: number; items: number }>();
  for (const r of rs) {
    const d = r.started_at.slice(0, 10);
    const entry = dayMap.get(d) ?? { success: 0, failed: 0, items: 0 };
    if (r.status === "success" || r.status === "partial") entry.success++;
    else entry.failed++;
    entry.items += r.items_persisted ?? 0;
    dayMap.set(d, entry);
  }
  const timeline: AgentTimelinePoint[] = Array.from(dayMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, v]) => ({ date: date.slice(5), success: v.success, failed: v.failed, items: v.items }));

  return {
    runs,
    sources: (srcs ?? []) as { id: string; name: string }[],
    stats: { total: rs.length, successRate, avgDuration, totalPersisted },
    timeline,
  };
}

const statusIcon = (status: string) => {
  if (status === "success") return <CheckCircle2 className="h-4 w-4 text-emerald-500" />;
  if (status === "partial") return <AlertCircle className="h-4 w-4 text-amber-500" />;
  if (status === "failed") return <XCircle className="h-4 w-4 text-red-500" />;
  return <Clock className="h-4 w-4 text-muted-foreground" />;
};

const statusVariant: Record<string, "default" | "destructive" | "secondary" | "outline"> = {
  success: "default",
  partial: "secondary",
  failed: "destructive",
  running: "outline",
};

function fmtDur(ms: number | null): string {
  if (!ms) return "—";
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

export default async function RunsPage({
  searchParams,
}: {
  searchParams: Promise<{ source?: string }>;
}) {
  const sp = await searchParams;
  const filter = sp.source ?? null;
  const { runs, sources, stats, timeline } = await loadRuns(filter);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2"><Activity className="h-7 w-7"/>Agent 运行记录</h1>
        <p className="text-muted-foreground mt-1">最近 100 次 agent_runs · 实时显示成功 / 失败 / 耗时 / 抓取量</p>
      </div>

      {/* Stats cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card>
          <CardContent className="pt-6">
            <p className="text-xs text-muted-foreground">本周运行</p>
            <p className="text-3xl font-bold mt-1">{stats.total}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-xs text-muted-foreground">成功率</p>
            <p className="text-3xl font-bold mt-1 text-emerald-600 dark:text-emerald-400">{stats.successRate}%</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-xs text-muted-foreground">平均耗时</p>
            <p className="text-3xl font-bold mt-1">{fmtDur(stats.avgDuration)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-xs text-muted-foreground">本周新增</p>
            <p className="text-3xl font-bold mt-1 text-violet-600 dark:text-violet-400">{stats.totalPersisted}</p>
          </CardContent>
        </Card>
      </div>

      {/* Timeline chart */}
      <RunsTimelineClient data={timeline} />

      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-sm text-muted-foreground">过滤源:</span>
        <a
          href="/admin/runs"
          className={"text-sm px-3 py-1 rounded-md border " + (!filter ? "bg-primary text-primary-foreground" : "hover:bg-muted")}
        >全部</a>
        <a
          href="/admin/runs?source=null"
          className={"text-sm px-3 py-1 rounded-md border " + (filter === "null" ? "bg-primary text-primary-foreground" : "hover:bg-muted")}
        >全量同步 (cron)</a>
        {sources.map((s) => (
          <a
            key={s.id}
            href={"/admin/runs?source=" + s.id}
            className={"text-sm px-3 py-1 rounded-md border " + (filter === s.id ? "bg-primary text-primary-foreground" : "hover:bg-muted")}
          >{s.name}</a>
        ))}
      </div>

      {/* Runs timeline */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">最近运行</CardTitle>
          <CardDescription>{runs.length} 条记录 · 按时间倒序</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {runs.length === 0 ? (
            <EmptyState kind="activity" message="暂无运行记录" hint="在「数据源」启用源后运行 pnpm agent:run" />
          ) : (
            <div className="divide-y">
              {runs.map((r) => {
                const src = Array.isArray(r.data_sources) ? r.data_sources[0] : r.data_sources;
                    const isCron = !r.source_id && r.llm_provider === "cron";
                return (
                  <div key={r.id} className="px-4 py-3 grid grid-cols-12 gap-3 items-start text-sm hover:bg-muted/30 transition">
                    <div className="col-span-1 pt-0.5">{statusIcon(r.status)}</div>
                    <div className="col-span-3 min-w-0">
                      <p className="font-medium truncate">{isCron ? "全量同步 (cron)" : (src?.name ?? (r.source_id ? r.source_id.slice(0, 8) : "—"))}</p>
                      <p className="text-xs text-muted-foreground">{new Date(r.started_at).toLocaleString("zh-CN")}</p>
                    </div>
                    <div className="col-span-2">
                      <Badge variant={statusVariant[r.status] ?? "outline"}>{r.status}</Badge>
                      {r.llm_provider && <p className="text-[10px] text-muted-foreground mt-0.5 font-mono">{r.llm_provider}</p>}
                    </div>
                    <div className="col-span-2 text-xs text-muted-foreground">
                      <p><span className="font-mono">{r.items_persisted ?? 0}</span> 新增</p>
                      <p><span className="font-mono">{r.items_fetched ?? 0}</span> 抓取 · <span className="font-mono">{r.items_deduped ?? 0}</span> 去重</p>
                    </div>
                    <div className="col-span-1 text-xs">
                      <span className="inline-flex items-center gap-1 text-muted-foreground">
                        <Timer className="h-3 w-3" />
                        {fmtDur(r.duration_ms)}
                      </span>
                    </div>
                    <div className="col-span-3 text-xs">
                      {r.error ? (
                        <p className="text-red-600 dark:text-red-400 font-mono truncate" title={r.error}>⚠ {r.error}</p>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
