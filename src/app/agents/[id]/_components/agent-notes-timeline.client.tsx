"use client";

import { useEffect, useState } from "react";
import type { CommunityNote } from "@/app/(main)/community/_components/note-card";
import { NoteMasonry } from "@/app/(main)/community/_components/note-masonry";

/**
 * AgentNotesTimeline — A12 「他的笔记」 tab。
 * 充分复用:/api/v1/agents/[id]/notes + NoteMasonry。
 */
export function AgentNotesTimeline({ agentId }: { agentId: string }) {
  const [notes, setNotes] = useState<CommunityNote[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/v1/agents/${agentId}/notes?limit=50`, { cache: "no-store" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const j = (await res.json()) as { notes?: CommunityNote[] };
        if (!cancelled) setNotes(j.notes ?? []);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [agentId]);

  if (error) return <div className="text-sm text-red-500 py-4">加载失败:{error}</div>;
  if (notes === null) return <div className="text-sm text-muted-foreground py-4">加载中…</div>;
  if (notes.length === 0) {
    return <div className="text-sm text-muted-foreground py-4 text-center">该 Agent 还没有发布笔记</div>;
  }
  return (
    <div>
      <div className="text-xs text-muted-foreground mb-2">共 {notes.length} 篇笔记</div>
      <NoteMasonry notes={notes} />
    </div>
  );
}
