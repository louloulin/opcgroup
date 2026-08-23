"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Activity, Play, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { apiFetch } from "@/lib/api";

type RunResult = {
  ok: boolean;
  source_id: string;
  fetched: number;
  persisted: number;
  deduped: number;
  truncated: number;
  duration_ms: number;
  error?: string;
};

export function AgentTrigger({ sourceId, sourceName }: { sourceId?: string; sourceName?: string }) {
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState<RunResult[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setRunning(true);
    setError(null);
    setResults(null);
    try {
      const r = await apiFetch("/api/admin/agent/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sourceId ? { sourceId } : {}),
      });
      const j = await r.json();
      if (!r.ok) {
        setError(j.error || "运行失败");
      } else {
        setResults(j.results || []);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "网络错误");
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <Button onClick={run} disabled={running} className="gap-2">
          {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
          {running ? "运行中..." : sourceName ? `运行 ${sourceName}` : "运行所有数据源"}
        </Button>
        {running && (
          <span className="text-sm text-muted-foreground flex items-center gap-1">
            <Activity className="h-3 w-3 animate-pulse text-violet-500" /> Agent 正在采集...
          </span>
        )}
      </div>

      {error && (
        <div className="flex items-start gap-2 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" /> {error}
        </div>
      )}

      {results && results.length > 0 && (
        <div className="space-y-2">
          {results.map((r, i) => (
            <div key={i} className="flex items-center gap-3 text-sm p-2 rounded-lg bg-muted/50">
              {r.ok ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 text-destructive shrink-0" />
              )}
              <span className="font-medium">Source {r.source_id.slice(0, 8)}</span>
              <Badge variant="outline">{r.fetched} 采集</Badge>
              <Badge variant="secondary">{r.persisted} 入库</Badge>
              <Badge variant="outline">{r.deduped} 去重</Badge>
              <span className="ml-auto text-xs text-muted-foreground">{r.duration_ms}ms</span>
              {r.error && <span className="text-xs text-destructive">{r.error}</span>}
            </div>
          ))}
        </div>
      )}

      {results && results.length === 0 && (
        <p className="text-sm text-muted-foreground">没有启用的数据源。请先在「数据源」中启用一个。</p>
      )}
    </div>
  );
}
