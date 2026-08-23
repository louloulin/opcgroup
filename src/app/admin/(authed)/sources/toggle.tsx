"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Power, PowerOff } from "lucide-react";
import { apiFetch } from "@/lib/api";

export function ToggleSourceButton({ sourceId, enabled }: { sourceId: string; enabled: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);

  function toggle() {
    setErr(null);
    start(async () => {
      const r = await apiFetch(`/api/admin/sources/${sourceId}/toggle`, { method: "POST" });
      const j = await r.json();
      if (!r.ok) setErr(j.error ?? "失败");
      else router.refresh();
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button size="sm" variant={enabled ? "outline" : "default"} onClick={toggle} disabled={pending}>
        {enabled ? <><PowerOff className="h-3 w-3 mr-1"/>禁用</> : <><Power className="h-3 w-3 mr-1"/>启用</>}
      </Button>
      {err && <span className="text-xs text-destructive">{err}</span>}
    </div>
  );
}
