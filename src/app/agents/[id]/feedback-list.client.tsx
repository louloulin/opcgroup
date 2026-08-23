"use client";

import { useState } from "react";
import { ThumbsUp, ThumbsDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { logError } from "@/lib/observability/log";

type AgentOutput = {
  id: string;
  kind: string;
  title: string | null;
  body: string;
  thumbs_up: number;
  thumbs_down: number;
};

type Props = {
  outputs: AgentOutput[];
};

/**
 * Renders an agent's recent outputs with per-row 👍 / 👎 buttons.
 * Submits via POST /api/v1/agents/feedback (calls opc_record_feedback RPC).
 * Disabled while in-flight; optimistic local tally for snappy UX.
 */
export function AgentFeedbackList({ outputs }: Props) {
  if (outputs.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        这个 Agent 还没有可评价的产出记录。
      </p>
    );
  }
  return (
    <div className="space-y-3">
      {outputs.map((o) => (
        <FeedbackRow key={o.id} output={o} />
      ))}
    </div>
  );
}

function FeedbackRow({ output }: { output: AgentOutput }) {
  const [up, setUp] = useState(output.thumbs_up);
  const [down, setDown] = useState(output.thumbs_down);
  const [busy, setBusy] = useState(false);
  const [voted, setVoted] = useState<"up" | "down" | null>(null);

  async function vote(v: 1 | -1) {
    if (busy) return;
    setBusy(true);
    // Optimistic
    const wasVoted = voted;
    if (voted === "up") setUp((n) => n - 1);
    if (voted === "down") setDown((n) => n - 1);
    if (v === 1) setUp((n) => n + 1);
    if (v === -1) setDown((n) => n + 1);
    setVoted(v === 1 ? "up" : "down");
    try {
      const res = await fetch("/api/v1/agents/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ output_id: output.id, vote: v }),
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
    } catch (e) {
      logError("agent-feedback", e, { outputId: output.id, vote: v });
      // Rollback
      if (v === 1) setUp((n) => n - 1);
      if (v === -1) setDown((n) => n - 1);
      if (wasVoted === "up") setUp((n) => n + 1);
      if (wasVoted === "down") setDown((n) => n + 1);
      setVoted(wasVoted);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-lg border p-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          {output.title && (
            <div className="text-sm font-medium mb-1">{output.title}</div>
          )}
          <p className="text-sm text-muted-foreground line-clamp-3">{output.body}</p>
          <div className="mt-1 text-xs text-muted-foreground">类型：{output.kind}</div>
        </div>
        <div className="flex flex-col gap-1">
          <Button
            variant={voted === "up" ? "default" : "outline"}
            size="sm"
            disabled={busy}
            onClick={() => vote(1)}
            title="这条输出有用"
          >
            <ThumbsUp className="h-3.5 w-3.5 mr-1" />
            {up}
          </Button>
          <Button
            variant={voted === "down" ? "destructive" : "outline"}
            size="sm"
            disabled={busy}
            onClick={() => vote(-1)}
            title="这条输出不准确"
          >
            <ThumbsDown className="h-3.5 w-3.5 mr-1" />
            {down}
          </Button>
        </div>
      </div>
    </div>
  );
}