"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Play, Loader2, RefreshCw } from "lucide-react";
import { apiFetch } from "@/lib/api";

export function RunNowButton({ sourceId }: { sourceId: string }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const run = () => {
    setError(null);
    startTransition(async () => {
      try {
        const r = await apiFetch("/api/admin/agent/run", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ sourceId }),
        });
        const j = await r.json();
        if (!j.ok) {
          setError(j.error ?? "请求失败");
        } else {
          router.refresh();
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      }
    });
  };

  return (
    <div className="flex items-center gap-1">
      {error && <span title={error} className="text-[10px] text-red-500">!</span>}
      <Button variant="outline" size="sm" onClick={run} disabled={pending} title="立即手动同步此数据源">
        {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin"/> : <Play className="h-3.5 w-3.5"/>}
      </Button>
    </div>
  );
}
