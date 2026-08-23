"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Star, Power, PowerOff, FlaskConical } from "lucide-react";
import { apiFetch } from "@/lib/api";

export function SetDefaultButton({ modelId }: { modelId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  return (
    <Button size="sm" variant="outline" disabled={pending} onClick={() => {
      setErr(null);
      start(async () => {
        const r = await apiFetch(`/api/admin/models/${modelId}/default`, { method: "POST" });
        const j = await r.json();
        if (!r.ok) setErr(j.error ?? "失败");
        else router.refresh();
      });
    }}>
      <Star className="h-3 w-3 mr-1"/>设为默认
      {err && <span className="ml-1 text-xs text-destructive">{err}</span>}
    </Button>
  );
}

export function ToggleModelButton({ modelId, enabled }: { modelId: string; enabled: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button size="sm" variant={enabled ? "outline" : "default"} disabled={pending} onClick={() => {
      start(async () => {
        await apiFetch(`/api/admin/models/${modelId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ enabled: !enabled }),
        });
        router.refresh();
      });
    }}>
      {enabled ? <><PowerOff className="h-3 w-3 mr-1"/>禁用</> : <><Power className="h-3 w-3 mr-1"/>启用</>}
    </Button>
  );
}

export function TestModelButton({ modelId }: { modelId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [result, setResult] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  return (
    <div className="flex items-center gap-1">
      <Button size="sm" variant="ghost" disabled={pending} onClick={() => {
        setResult(null); setErr(null);
        start(async () => {
          const r = await apiFetch(`/api/admin/models/${modelId}/test`, { method: "POST" });
          const j = await r.json();
          if (!r.ok) setErr(j.error ?? "失败");
          else setResult(`${j.model ?? "ok"} · ${j.duration_ms}ms`);
          router.refresh();
        });
      }}>
        <FlaskConical className="h-3 w-3 mr-1"/>测试
      </Button>
      {result && <span className="text-xs text-emerald-600">{result}</span>}
      {err && <span className="text-xs text-destructive max-w-[200px] truncate">{err}</span>}
    </div>
  );
}
