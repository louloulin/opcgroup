"use client";
import { useState, useEffect, useCallback } from "react";
import { EmptyState } from "@/components/admin/empty-state";
import { Bot, RefreshCw, Play, Pause, Zap, Clock, AlertTriangle, CheckCircle2, XCircle, Activity, Database, Layers, Brain } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { apiFetch } from "@/lib/api";

export const dynamic = "force-static";

/* -------------------------------------------------------------------------- */
/*                                   types                                    */
/* -------------------------------------------------------------------------- */

type SourceRow = {
  id: string;
  name: string;
  kind: string;
  target_type: string;
  enabled: boolean;
  last_run_status: string | null;
  last_run_at: string | null;
  last_error: string | null;
  last_run_items: number | null;
};

type MemoryRow = {
  id: string;
  source_id: string;
  attempt: number;
  selector: string | null;
  result_kind: string;
  items_fetched: number | null;
  items_persisted: number | null;
  duration_ms: number | null;
  error_message: string | null;
  learned_at: string;
};

type Stats = {
  totalSources: number;
  enabledSources: number;
  runningSources: number;
  failingSources: number;
  totalItems24h: number;
  autoDisabled7d: number;
  curatorKeep24h: number;
  curatorDedupe24h: number;
  curatorDrop24h: number;
};

/* -------------------------------------------------------------------------- */
/*                                   page                                     */
/* -------------------------------------------------------------------------- */

export default function AgentPage() {
  const [sources, setSources] = useState<SourceRow[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [memory, setMemory] = useState<MemoryRow[]>([]);
  const [stats, setStats] = useState<Stats>({ totalSources: 0, enabledSources: 0, runningSources: 0, failingSources: 0, totalItems24h: 0, autoDisabled7d: 0, curatorKeep24h: 0, curatorDedupe24h: 0, curatorDrop24h: 0 });
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const fetchSources = useCallback(async () => {
    const r = await apiFetch("/api/admin/agent/sources");
    const j = await r.json();
    setSources(j.sources ?? []);
    setStats(j.stats ?? stats);
    setLoading(false);
  }, []);

  const fetchMemory = useCallback(async (sourceId: string | null) => {
    const url = sourceId
      ? `/api/admin/agent/memory?source_id=${sourceId}&limit=30`
      : `/api/admin/agent/memory?limit=30`;
    const r = await apiFetch(url);
    const j = await r.json();
    setMemory(j.memory ?? []);
  }, []);

  useEffect(() => { fetchSources(); }, [fetchSources]);
  useEffect(() => {
    // null = global timeline; otherwise the selected source's memory.
    fetchMemory(selectedId);
  }, [selectedId, fetchMemory]);

  const handleRetry = async (sourceId: string) => {
    setActionLoading(sourceId);
    await apiFetch("/api/admin/agent/retry", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ sourceId }) });
    setActionLoading(null);
    fetchSources();
  };

  const handleToggle = async (sourceId: string, enabled: boolean) => {
    setActionLoading(sourceId);
    await apiFetch("/api/admin/agent/enable", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ sourceId, enabled }) });
    setActionLoading(null);
    fetchSources();
  };

  const selected = sources.find((s) => s.id === selectedId);

  const statusIcon = (s: string | null) => {
    switch (s) {
      case "ok": case "success": return <CheckCircle2 className="h-3.5 w-3.5 text-green-500" />;
      case "running": return <Activity className="h-3.5 w-3.5 text-blue-500 animate-pulse" />;
      case "failed": case "partial": return <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />;
      default: return <Clock className="h-3.5 w-3.5 text-muted-foreground" />;
    }
  };

  const kindBadge = (k: string) => {
    const map: Record<string, string> = { rss: "RSS", "json-api": "JSON API", csv: "CSV", "url-quote": "URL", flight: "Flight", "html-scrape": "HTML Scrape" };
    return <Badge variant="outline" className="text-[10px] px-1.5 py-0">{map[k] ?? k}</Badge>;
  };

  const resultKindBadgeVariant = (k: string): "default" | "secondary" | "destructive" | "outline" => {
    if (k === "curator_drop") return "destructive";
    if (k === "curator_dedupe") return "secondary";
    if (k === "curator_keep") return "default";
    if (k === "curator_insert_failed") return "destructive";
    if (k === "ok" || k === "success") return "default";
    if (k === "empty" || k === "partial") return "secondary";
    return "outline";
  };

  const timelineDotColor = (k: string) => {
    if (k === "curator_drop") return "bg-red-500";
    if (k === "curator_dedupe") return "bg-orange-500";
    if (k === "curator_keep") return "bg-emerald-500";
    if (k === "curator_insert_failed") return "bg-red-700";
    if (k === "ok" || k === "success") return "bg-green-500";
    if (k === "empty") return "bg-gray-400";
    return "bg-amber-500";
  };

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)]">
      {/* header */}
      <div className="flex items-center justify-between px-6 py-3 border-b bg-card shrink-0">
        <div className="flex items-center gap-2">
          <Bot className="h-5 w-5 text-primary" />
          <h1 className="text-lg font-semibold">Agent 自学习</h1>
        </div>
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <span className="flex items-center gap-1"><Database className="h-3 w-3" />{stats.enabledSources}/{stats.totalSources} 活跃</span>
          <span className="flex items-center gap-1"><Activity className="h-3 w-3" />{stats.runningSources} 运行中</span>
          <span className="flex items-center gap-1"><AlertTriangle className="h-3 w-3" />{stats.failingSources} 异常</span>
          <span className="flex items-center gap-1"><Zap className="h-3 w-3" />{stats.totalItems24h} 条/24h</span>
          <span className="flex items-center gap-1" title="策展 Agent 24h 通过"><Brain className="h-3 w-3 text-emerald-500" />{stats.curatorKeep24h} 通过</span>
          <span className="flex items-center gap-1" title="策展 Agent 24h 去重"><Layers className="h-3 w-3 text-orange-500" />{stats.curatorDedupe24h} 去重</span>
          <span className="flex items-center gap-1" title="策展 Agent 24h 丢弃"><XCircle className="h-3 w-3 text-red-500" />{stats.curatorDrop24h} 丢弃</span>
          <span className="flex items-center gap-1"><Pause className="h-3 w-3" />{stats.autoDisabled7d} 自动禁用</span>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={fetchSources}><RefreshCw className="h-3.5 w-3.5" /></Button>
        </div>
      </div>

      {/* body: three-pane */}
      <div className="flex flex-1 overflow-hidden">
        {/* left: source list */}
        <div className="w-72 shrink-0 border-r overflow-y-auto bg-card/50">
          <div className="p-2 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider px-3 pt-3">数据源</div>
          {sources.map((s) => (
            <button
              key={s.id}
              onClick={() => setSelectedId(s.id)}
              className={`w-full text-left px-3 py-2 text-sm hover:bg-accent transition flex items-center gap-2 ${selectedId === s.id ? "bg-accent" : ""}`}
            >
              <span className="shrink-0">{statusIcon(s.last_run_status)}</span>
              <span className="flex-1 truncate">{s.name}</span>
              {kindBadge(s.kind)}
            </button>
          ))}
        </div>

        {/* center: detail */}
        <div className="flex-1 overflow-y-auto p-6">
          {selected ? (
            <Tabs defaultValue="overview" className="w-full">
              <TabsList className="mb-4">
                <TabsTrigger value="overview">概览</TabsTrigger>
                <TabsTrigger value="config">配置</TabsTrigger>
                <TabsTrigger value="memory">自学习日志</TabsTrigger>
              </TabsList>

              <TabsContent value="overview">
                <div className="grid grid-cols-2 gap-4">
                  <Card className="p-4">
                    <div className="text-xs text-muted-foreground mb-1">名称</div>
                    <div className="font-medium">{selected.name}</div>
                  </Card>
                  <Card className="p-4">
                    <div className="text-xs text-muted-foreground mb-1">类型</div>
                    <div className="flex items-center gap-2">{kindBadge(selected.kind)} <span className="text-sm">{selected.target_type}</span></div>
                  </Card>
                  <Card className="p-4">
                    <div className="text-xs text-muted-foreground mb-1">状态</div>
                    <div className="flex items-center gap-2">
                      <Badge variant={selected.enabled ? "default" : "secondary"}>{selected.enabled ? "启用" : "禁用"}</Badge>
                      {selected.last_run_status && <Badge variant="outline">{selected.last_run_status}</Badge>}
                    </div>
                  </Card>
                  <Card className="p-4">
                    <div className="text-xs text-muted-foreground mb-1">最近运行</div>
                    <div className="text-sm">{selected.last_run_at ? new Date(selected.last_run_at).toLocaleString("zh-CN") : "从未运行"}</div>
                    {selected.last_run_items != null && <div className="text-xs text-muted-foreground mt-1">抓取 {selected.last_run_items} 条</div>}
                  </Card>
                  {selected.last_error && (
                    <Card className="p-4 col-span-2 border-amber-200 bg-amber-50 dark:bg-amber-950/20">
                      <div className="text-xs text-amber-600 mb-1 font-medium">最近错误</div>
                      <div className="text-sm text-amber-700 dark:text-amber-400">{selected.last_error}</div>
                    </Card>
                  )}
                </div>
                <div className="flex gap-2 mt-4">
                  <Button size="sm" variant="outline" onClick={() => handleRetry(selected.id)} disabled={actionLoading === selected.id}>
                    <Play className="h-3.5 w-3.5 mr-1" />
                    {actionLoading === selected.id ? "执行中..." : "立即运行"}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => handleToggle(selected.id, !selected.enabled)} disabled={actionLoading === selected.id}>
                    {selected.enabled ? <Pause className="h-3.5 w-3.5 mr-1" /> : <Play className="h-3.5 w-3.5 mr-1" />}
                    {selected.enabled ? "禁用" : "启用"}
                  </Button>
                </div>
              </TabsContent>

              <TabsContent value="config">
                <Card className="p-4">
                  <pre className="text-xs text-muted-foreground whitespace-pre-wrap font-mono">{JSON.stringify(selected, null, 2)}</pre>
                </Card>
              </TabsContent>

              <TabsContent value="memory">
                {memory.length === 0 ? (
                  <EmptyState kind="bot" message="暂无自学习日志" />
                ) : (
                  <div className="space-y-2">
                    {memory.map((m) => (
                      <Card key={m.id} className="p-3">
                        <div className="flex items-center gap-2 text-xs">
                          <Badge variant={resultKindBadgeVariant(m.result_kind)} className="text-[10px]">
                            {m.result_kind}
                          </Badge>
                          <span className="text-muted-foreground">attempt #{m.attempt}</span>
                          {m.selector && <span className="text-muted-foreground">selector: {m.selector}</span>}
                          {m.duration_ms != null && <span className="text-muted-foreground">{m.duration_ms}ms</span>}
                          {m.items_fetched != null && <span className="text-muted-foreground">{m.items_fetched} fetched / {m.items_persisted} persisted</span>}
                          <span className="ml-auto text-muted-foreground">{new Date(m.learned_at).toLocaleString("zh-CN")}</span>
                        </div>
                        {m.error_message && <div className="text-xs text-red-500 mt-1">{m.error_message}</div>}
                      </Card>
                    ))}
                  </div>
                )}
              </TabsContent>
            </Tabs>
          ) : (
            <div className="flex flex-col items-center justify-center h-full text-muted-foreground gap-4 px-6">
              <Brain className="h-12 w-12 opacity-20" />
              <div className="text-center space-y-2">
                <p className="text-sm font-medium">Agent 自学习监控</p>
                <p className="text-xs max-w-xs">
                  左侧列表显示所有数据源及其运行状态。点击任一数据源查看详细配置、运行历史和自学习日志。
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3 mt-2">
                <div className="rounded-lg border bg-card p-3 text-center min-w-[100px]">
                  <p className="text-lg font-bold text-green-600">{stats.enabledSources}</p>
                  <p className="text-[10px] text-muted-foreground">活跃数据源</p>
                </div>
                <div className="rounded-lg border bg-card p-3 text-center min-w-[100px]">
                  <p className="text-lg font-bold text-blue-600">{stats.runningSources}</p>
                  <p className="text-[10px] text-muted-foreground">运行中</p>
                </div>
                <div className="rounded-lg border bg-card p-3 text-center min-w-[100px]">
                  <p className="text-lg font-bold text-amber-600">{stats.failingSources}</p>
                  <p className="text-[10px] text-muted-foreground">异常</p>
                </div>
                <div className="rounded-lg border bg-card p-3 text-center min-w-[100px]">
                  <p className="text-lg font-bold text-violet-600">{stats.totalItems24h}</p>
                  <p className="text-[10px] text-muted-foreground">24h 入库</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* right: timeline */}
        <div className="w-64 shrink-0 border-l overflow-y-auto bg-card/50 p-3">
          <div className="flex items-center justify-between mb-2">
            <div className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
              {selectedId ? "选中源 · 学习日志" : "运行时间线 · 全站"}
            </div>
            {selectedId && (
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="text-[10px] text-muted-foreground hover:text-foreground underline"
              >查看全站</button>
            )}
          </div>
          {memory.slice(0, 15).map((m) => (
            <div key={m.id} className="flex items-start gap-2 py-1.5 border-b border-border/50 last:border-0">
              <div className={`mt-0.5 h-2 w-2 rounded-full shrink-0 ${timelineDotColor(m.result_kind)}`} />
              <div className="min-w-0">
                <div className="text-xs truncate">{m.result_kind} · #{m.attempt}</div>
                <div className="text-[10px] text-muted-foreground">{new Date(m.learned_at).toLocaleTimeString("zh-CN")}</div>
              </div>
            </div>
          ))}
          {memory.length === 0 && <EmptyState kind="bot" message="暂无记录" />}
        </div>
      </div>
    </div>
  );
}
