"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, Check, X, ListChecks } from "lucide-react";
import { apiFetch } from "@/lib/api";

export type BulkItem = { id: string; title?: string | null; target_type?: string };

export function BulkActions({
  items,
  selected,
  setSelected,
}: {
  items: BulkItem[];
  selected: Set<string>;
  setSelected: (s: Set<string>) => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState<"approve" | "reject" | null>(null);
  const [result, setResult] = useState<{ ok: number; failed: number } | null>(null);

  const allSelected = items.length > 0 && selected.size === items.length;
  const someSelected = selected.size > 0 && selected.size < items.length;

  function toggleAll() {
    if (selected.size === items.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(items.map((i) => i.id)));
    }
  }

  async function bulk(action: "approve" | "reject") {
    if (selected.size === 0) return;
    setBusy(action);
    setResult(null);
    const ids = Array.from(selected);
    try {
      const r = await apiFetch(`/api/admin/review/bulk/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids }),
      });
      const j = await r.json();
      setResult({ ok: j.ok ?? 0, failed: j.failed ?? 0 });
      setSelected(new Set()); // auto-clear after bulk op
    } catch (e) {
      setResult({ ok: 0, failed: ids.length });
    }
    setBusy(null);
    startTransition(() => router.refresh());
  }

  return (
    <Card className="border-violet-500/30 bg-violet-500/5">
      <CardContent className="py-3 px-4 flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
          <input
            type="checkbox"
            checked={allSelected}
            ref={(el) => { if (el) el.indeterminate = someSelected; }}
            onChange={toggleAll}
            className="h-4 w-4 rounded border-border"
          />
          <ListChecks className="h-4 w-4" />
          已选 <span className="font-mono">{selected.size}</span> / {items.length}
        </label>
        <div className="flex-1" />
        {result && (
          <Badge variant={result.failed === 0 ? "default" : "destructive"}>
            成功 {result.ok} · 失败 {result.failed}
          </Badge>
        )}
        <Button
          size="sm"
          disabled={selected.size === 0 || busy !== null || pending}
          onClick={() => bulk("approve")}
          className="gap-1"
        >
          {busy === "approve" ? <Loader2 className="h-3 w-3 animate-spin"/> : <Check className="h-3 w-3"/>}
          批量批准
        </Button>
        <Button
          size="sm"
          variant="destructive"
          disabled={selected.size === 0 || busy !== null || pending}
          onClick={() => bulk("reject")}
          className="gap-1"
        >
          {busy === "reject" ? <Loader2 className="h-3 w-3 animate-spin"/> : <X className="h-3 w-3"/>}
          批量拒绝
        </Button>
      </CardContent>
    </Card>
  );
}
