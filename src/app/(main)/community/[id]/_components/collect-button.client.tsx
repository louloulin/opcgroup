"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Star } from "lucide-react";

/**
 * CollectButton — A6 收藏按钮。
 * 充分复用:community_collections 表 + collect_count 字段,API 已在 Wave 2 建好。
 */
export function CollectButton({
  noteId,
  currentUserId,
  initialCount,
  initialCollected,
}: {
  noteId: string;
  currentUserId: string | null;
  initialCount: number;
  initialCollected: boolean;
}) {
  const [collected, setCollected] = useState(initialCollected);
  const [count, setCount] = useState(initialCount);
  const [loading, setLoading] = useState(false);

  async function toggle() {
    if (!currentUserId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/v1/community/notes/${noteId}/collect`, {
        method: collected ? "DELETE" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ user_id: currentUserId }),
      });
      if (!res.ok) return;
      setCollected(!collected);
      setCount((c) => Math.max(0, c + (collected ? -1 : 1)));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button variant={collected ? "default" : "outline"} size="sm" onClick={toggle} disabled={loading || !currentUserId}>
      <Star className={`h-4 w-4 mr-1 ${collected ? "fill-current" : ""}`} />
      {collected ? `已收藏 ${count}` : `收藏 ${count}`}
    </Button>
  );
}
