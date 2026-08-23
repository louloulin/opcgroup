"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Check } from "lucide-react";
import { apiFetch } from "@/lib/api";

export function UpdateProfileForm({ currentName }: { currentName: string }) {
  const router = useRouter();
  const [name, setName] = useState(currentName);
  const [pending, startTransition] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const r = await apiFetch("/api/auth/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ display_name: name }),
      });
      const j = await r.json();
      if (r.ok) {
        setMsg("已更新");
        router.refresh();
      } else {
        setMsg(j.error ?? "更新失败");
      }
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="display_name">显示名称</Label>
        <Input id="display_name" value={name} onChange={(e) => setName(e.target.value)} placeholder="你的名字" />
      </div>
      {msg && <p className="text-sm text-muted-foreground">{msg}</p>}
      <Button type="submit" disabled={pending} className="gap-2">
        <Check className="h-4 w-4" />{pending ? "保存中..." : "保存"}
      </Button>
    </form>
  );
}
