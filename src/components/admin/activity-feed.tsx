"use client";

import { useState, useEffect } from "react";
import { Badge } from "@/components/ui/badge";
import { Activity, CheckCircle2, AlertCircle, Clock, Sparkles } from "lucide-react";
import { apiFetch } from "@/lib/api";

type ActivityItem = {
  id: string;
  type: "agent_run" | "review" | "model_change";
  status: string;
  summary: string;
  detail: string;
  created_at: string;
};

export function ActivityFeed({ initialItems }: { initialItems: ActivityItem[] }) {
  const [items, setItems] = useState(initialItems);

  // Poll for updates every 30s
  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        const r = await apiFetch("/api/admin/activity?limit=10");
        if (r.ok) {
          const j = await r.json();
          if (j.items) setItems(j.items);
        }
      } catch {}
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  if (items.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground text-sm">
        <Activity className="h-8 w-8 mx-auto mb-2 opacity-30" />
        暂无活动记录
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {items.map((item) => (
        <div key={item.id} className="flex items-start gap-3 p-2 rounded-lg hover:bg-muted/50 transition-colors text-sm">
          <div className="mt-0.5 shrink-0">
            {item.type === "agent_run" && item.status === "success" && <CheckCircle2 className="h-4 w-4 text-emerald-500" />}
            {item.type === "agent_run" && item.status === "failed" && <AlertCircle className="h-4 w-4 text-destructive" />}
            {item.type === "agent_run" && item.status === "running" && <Activity className="h-4 w-4 text-violet-500 animate-pulse" />}
            {item.type === "review" && <Sparkles className="h-4 w-4 text-amber-500" />}
            {item.type === "model_change" && <Clock className="h-4 w-4 text-blue-500" />}
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-medium">{item.summary}</p>
            <p className="text-xs text-muted-foreground truncate">{item.detail}</p>
          </div>
          <Badge variant="outline" className="shrink-0 text-[10px]">{item.status}</Badge>
        </div>
      ))}
    </div>
  );
}
