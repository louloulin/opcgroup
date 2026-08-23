import Link from "next/link";
import { EmptyState } from "@/components/admin/empty-state";
import { getAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Database, Plus, Activity, AlertCircle, AlertTriangle, CheckCircle2, Play, RefreshCw, Brain, Layers, Sparkles, ChevronDown } from "lucide-react";
import { ToggleSourceButton } from "./toggle";
import { RunNowButton } from "./run-now";

export const dynamic = "force-dynamic";

async function loadSources() {
  const admin = getAdminClient();
  if (!admin) return [];
  const { data } = await admin
    .from("data_sources")
    .select("id,name,kind,target_type,enabled,last_run_at,last_run_status,last_run_items,last_error,config")
    .order("created_at", { ascending: false });
  return data ?? [];
}

async function load7dCurve() {
  const admin = getAdminClient();
  if (!admin) return [] as { day: string; persisted: number; runs: number }[];
  const since = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
  const { data } = await admin
    .from("agent_runs")
    .select("started_at,items_persisted,status")
    .gte("started_at", since)
    .neq("llm_provider", "cron");
  const byDay = new Map<string, { persisted: number; runs: number }>();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() - i * 24 * 3600 * 1000);
    byDay.set(d.toISOString().slice(0, 10), { persisted: 0, runs: 0 });
  }
  for (const r of data ?? []) {
    const day = new Date(r.started_at).toISOString().slice(0, 10);
    const cur = byDay.get(day) ?? { persisted: 0, runs: 0 };
    cur.persisted += r.items_persisted ?? 0;
    cur.runs += 1;
    byDay.set(day, cur);
  }
  return [...byDay.entries()].map(([day, v]) => ({ day: day.slice(5), ...v }));
}

const kindLabel: Record<string, string> = { rss: "RSS", "json-api": "JSON API", csv: "CSV", "url-quote": "URL 摘要", "html-scrape": "HTML 抓取", flight: "Flight 抓取" };

const targetLabel: Record<string, string> = { product: "产品", news: "资讯", community: "社区", event: "赛事", tool: "工具", venue: "场地", radar: "雷达" };

/* -------------------------------------------------------------------------- */
/*                 Selector-learning panel helpers (task 8.7)                 */
/* -------------------------------------------------------------------------- */

type LearnedSelectors = {
  itemSelector: string;
  titleSelector?: string;
  urlSelector?: string;
  descSelector?: string;
  imageSelector?: string;
};

type LearnedEntry = {
  selectors: LearnedSelectors;
  items_count: number;
  learned_at: string;
  prev_selector: string | null;
};

/**
 * Read the selector-learning history out of `data_sources.config`. Returns an
 * empty list if the source has never had an LLM-based learning attempt.
 */
function readLearningHistory(config: unknown): LearnedEntry[] {
  const c = (config ?? {}) as Record<string, unknown>;
  const raw = c.selectors_learned;
  if (!raw || typeof raw !== "object") return [];
  return Object.entries(raw as Record<string, unknown>)
    .map(([, v]) => v as LearnedEntry)
    .filter((v) => v && typeof v === "object" && v.selectors && typeof v.selectors === "object")
    .sort((a, b) => new Date(b.learned_at).getTime() - new Date(a.learned_at).getTime());
}

/**
 * The active selector each kind reads. Mirrors the helper in
 * `src/lib/agent/orchestrator.ts:selectorFieldForKind` so the UI shows the
 * SAME value the orchestrator actually applies.
 */
function activeSelectorFor(kind: string, config: Record<string, unknown>): string | null {
  if (kind === "html-scrape") {
    return (config.itemSelector as string | undefined) ?? (config.selector as string | undefined) ?? null;
  }
  return (config.selector as string | undefined) ?? null;
}

function candidatesList(config: Record<string, unknown>): string[] {
  const raw = config.selector_candidates;
  if (typeof raw !== "string" || !raw.trim()) return [];
  return raw.split(",").map((s) => s.trim()).filter(Boolean);
}

function SelectorLearningPanel({
  kind,
  config,
}: {
  kind: string;
  config: Record<string, unknown>;
}) {
  const active = activeSelectorFor(kind, config);
  const candidates = candidatesList(config);
  const history = readLearningHistory(config);

  // Only show for kinds that actually consume a CSS selector.
  if (kind !== "html-scrape" && kind !== "flight") return null;

  const hasAnything = active || candidates.length > 0 || history.length > 0;
  if (!hasAnything) return null;

  return (
    <details className="mt-3 rounded-md border bg-muted/30 px-3 py-2 group">
      <summary className="flex items-center gap-2 text-xs font-medium text-muted-foreground cursor-pointer select-none list-none">
        <Brain className="h-3.5 w-3.5"/>
        <span>Selector learning history</span>
        {history.length > 0 && (
          <Badge variant="outline" className="ml-1 text-[10px]">{history.length} learned</Badge>
        )}
        <ChevronDown className="h-3.5 w-3.5 ml-auto transition-transform group-open:rotate-180"/>
      </summary>
      <div className="mt-2 space-y-3">
        {active && (
          <div>
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground mb-1">Active</p>
            <code className="block text-xs font-mono bg-background border rounded px-2 py-1 break-all">{active}</code>
          </div>
        )}
        {candidates.length > 0 && (
          <div>
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground mb-1 flex items-center gap-1">
              <Layers className="h-3 w-3"/>Candidates ({candidates.length})
            </p>
            <ol className="space-y-1">
              {candidates.map((c, i) => (
                <li key={i} className="text-xs font-mono bg-background border rounded px-2 py-1 break-all">
                  <span className="text-muted-foreground mr-1.5">{i + 1}.</span>{c}
                </li>
              ))}
            </ol>
          </div>
        )}
        {history.length > 0 && (
          <div>
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground mb-1 flex items-center gap-1">
              <Sparkles className="h-3 w-3"/>Learned ({history.length})
            </p>
            <div className="space-y-1.5">
              {history.map((h, i) => (
                <div key={i} className="text-xs bg-background border rounded px-2 py-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <code className="font-mono break-all">{h.selectors.itemSelector}</code>
                    <Badge variant="secondary" className="shrink-0 text-[10px]">{h.items_count} hits</Badge>
                  </div>
                  <p className="text-[10px] text-muted-foreground mt-1">
                    {new Date(h.learned_at).toLocaleString("zh-CN")}
                    {h.prev_selector && (
                      <> · 替代 <code className="font-mono">{h.prev_selector.slice(0, 32)}</code></>
                    )}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
        {history.length === 0 && candidates.length === 0 && (
          <p className="text-xs text-muted-foreground italic">
            尚未触发自学习。下次零结果运行时，agent 会先轮换 candidates，无效后再调 LLM 推断并写入 learned。
          </p>
        )}
      </div>
    </details>
  );
}

export default async function SourcesPage() {
  const [sources, curve] = await Promise.all([loadSources(), load7dCurve()]);
  const enabledCount = sources.filter((s) => s.enabled).length;
  const healthyCount = sources.filter((s) => s.last_run_status === "ok" || s.last_run_status === "success" || s.last_run_status === "partial").length;
  const failingCount = sources.filter((s) => s.last_run_status === "failed" || (s.last_run_at && s.last_error)).length;
  const maxPersisted = Math.max(1, ...curve.map((c) => c.persisted));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2"><Database className="h-7 w-7"/>数据源</h1>
          <p className="text-muted-foreground mt-1">AI Agent 自动采集 · 启用后由 <code className="bg-muted px-1 rounded">0 2 * * *</code> cron 同步</p>
        </div>
        <Button asChild><Link href="/admin/sources/new"><Plus className="h-4 w-4 mr-1"/>新增</Link></Button>
      </div>

      {/* Stats bar */}
      <div className="grid grid-cols-3 gap-3">
        <Card>
          <CardContent className="pt-6">
            <p className="text-xs text-muted-foreground">已启用</p>
            <p className="text-3xl font-bold mt-1">{enabledCount}<span className="text-base text-muted-foreground font-normal"> / {sources.length}</span></p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-xs text-muted-foreground flex items-center gap-1"><CheckCircle2 className="h-3 w-3 text-emerald-500"/>运行健康</p>
            <p className="text-3xl font-bold mt-1 text-emerald-600 dark:text-emerald-400">{healthyCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-xs text-muted-foreground flex items-center gap-1"><AlertTriangle className="h-3 w-3 text-red-500"/>运行异常</p>
            <p className="text-3xl font-bold mt-1 text-red-600 dark:text-red-400">{failingCount}</p>
          </CardContent>
        </Card>
      </div>

      {/* 7d sync curve */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">最近 7 天同步曲线</CardTitle>
          <CardDescription>每日新增 (item_persisted) 数量</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-end gap-2 h-32">
            {curve.map((c) => (
              <div key={c.day} className="flex-1 flex flex-col items-center gap-1 min-w-0">
                <span className="text-[10px] text-muted-foreground tabular-nums">{c.persisted}</span>
                <div
                  className="w-full bg-emerald-500/70 dark:bg-emerald-400/70 rounded-t"
                  style={{ height: `${Math.max(4, (c.persisted / maxPersisted) * 100)}px` }}
                  title={`${c.day} · ${c.persisted} 条 · ${c.runs} 次`}
                />
                <span className="text-[10px] text-muted-foreground tabular-nums">{c.day}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Sources list */}
      {sources.length === 0 ? (
        <EmptyState kind="plug" message="暂无数据源" />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {sources.map((s) => (
            <Card key={s.id}>
              <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0">
                <div className="min-w-0">
                  <CardTitle className="text-base truncate">{s.name}</CardTitle>
                  <div className="flex items-center gap-1.5 mt-1.5">
                    <Badge variant="outline">{kindLabel[s.kind] ?? s.kind}</Badge>
                    <Badge variant="secondary">{targetLabel[s.target_type] ?? s.target_type}</Badge>
                    {s.last_run_status === "ok" || s.last_run_status === "success" ? (
                      <Badge className="bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"><CheckCircle2 className="h-3 w-3 mr-0.5"/>健康</Badge>
                    ) : s.last_run_status === "failed" ? (
                      <Badge variant="destructive"><AlertCircle className="h-3 w-3 mr-0.5"/>失败</Badge>
                    ) : s.last_run_status === "partial" ? (
                      <Badge variant="secondary">部分</Badge>
                    ) : null}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <RunNowButton sourceId={s.id} />
                  <ToggleSourceButton sourceId={s.id} enabled={s.enabled} />
                </div>
              </CardHeader>
              <CardContent className="space-y-2">
                <p className="text-xs text-muted-foreground">
                  上次运行：{s.last_run_at ? new Date(s.last_run_at).toLocaleString("zh-CN") : "从未"} · 入库 {s.last_run_items ?? 0} 条
                </p>
                {s.last_error && (
                  <div className="flex items-start gap-2 px-3 py-2 rounded-md bg-red-500/10 border border-red-500/20">
                    <AlertCircle className="h-4 w-4 text-red-500 shrink-0 mt-0.5"/>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-red-700 dark:text-red-400">最后错误</p>
                      <p className="text-xs text-red-600/80 dark:text-red-300/80 font-mono mt-0.5 break-all">{s.last_error}</p>
                    </div>
                  </div>
                )}
                <SelectorLearningPanel kind={s.kind} config={(s.config ?? {}) as Record<string, unknown>} />
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
