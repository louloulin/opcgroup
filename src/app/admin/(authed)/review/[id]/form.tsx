"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Check, X, Loader2 } from "lucide-react";
import { apiFetch } from "@/lib/api";

export function ApproveRejectForm({
  queueId,
  extractedId,
  defaults,
}: {
  queueId: string;
  targetType: string;
  extractedId: string;
  defaults: { title?: string; summary?: string; image?: string };
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [reason, setReason] = useState("");
  const [title, setTitle] = useState(defaults.title ?? "");
  const [summary, setSummary] = useState(defaults.summary ?? "");
  const [error, setError] = useState<string | null>(null);

  function action(kind: "approve" | "reject") {
    setError(null);

    // Confirm dialog (using ASCII-safe quotes)
    const titleStr = title || "(unnamed)";
    const confirmMsg =
      kind === "approve"
        ? "Publish \"" + titleStr + "\"? This cannot be undone."
        : "Reject \"" + titleStr + "\"" + (reason ? " (reason: " + reason + ")" : "") + "? This cannot be undone.";
    if (!window.confirm(confirmMsg)) return;

    startTransition(async () => {
      const r = await apiFetch(`/api/admin/review/${queueId}/${kind}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          extractedId,
          reason: kind === "reject" ? reason : undefined,
          overrides: kind === "approve" ? { title, summary } : undefined,
        }),
      });
      const j = await r.json();
      if (!r.ok) {
        setError(j.error ?? "Operation failed");
        return;
      }
      router.push("/admin/review");
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="title">标题（可改）</Label>
        <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="summary">摘要（可改）</Label>
        <Input id="summary" value={summary} onChange={(e) => setSummary(e.target.value)} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="reason">拒绝原因（仅拒绝时使用）</Label>
        <Input
          id="reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="如：内容重复 / 无关 / 低质"
        />
      </div>

      {error && <div className="text-sm text-destructive">{error}</div>}

      <div className="flex gap-2">
        <Button onClick={() => action("approve")} disabled={pending} className="flex-1">
          {pending ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Check className="h-4 w-4 mr-1" />}
          {pending ? "发布中…" : "批准发布"}
        </Button>
        <Button onClick={() => action("reject")} disabled={pending} variant="destructive" className="flex-1">
          {pending ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <X className="h-4 w-4 mr-1" />}
          {pending ? "拒绝中…" : "拒绝"}
        </Button>
      </div>
    </div>
  );
}
