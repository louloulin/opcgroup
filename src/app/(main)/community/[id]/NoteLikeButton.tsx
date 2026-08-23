"use client";

import { useState } from "react";
import { Heart } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Client-side like button for community notes.
 *
 * - Web: 走 /api/v1/community/notes/[id]/like（v1 路由 deployed 后生效）
 * - App (Capacitor): 走 opc.lumosai.cc/api/v1/community/notes/[id]/like
 * - 失败时回退：直连 Supabase（需要登录态 + community_likes 表 RLS 允许 upsert）
 * - 未登录 / 写入失败：revert 状态
 */
export function NoteLikeButton({
  noteId,
  initialCount,
}: {
  noteId: string;
  initialCount: number;
}) {
  const [liked, setLiked] = useState(false);
  const [count, setCount] = useState(initialCount);

  async function toggle() {
    const wasLiked = liked;
    setLiked(!wasLiked);
    setCount((c) => c + (wasLiked ? -1 : 1));
    try {
      // 1) try apiFetch /api/v1/community/notes/[id]/like
      const { apiFetch } = await import("@/lib/api");
      const res = await apiFetch(
        `/api/v1/community/notes/${encodeURIComponent(noteId)}/like`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ like: !wasLiked }),
        },
      );
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        if (typeof data?.like_count === "number") setCount(data.like_count);
        return;
      }
      // 2) fallback: direct Supabase
      const { createClient } = await import("@/lib/supabase/client");
      const sb = createClient();
      if (!sb) throw new Error("no_client");
      const { data: { user } } = await sb.auth.getUser();
      if (!user) throw new Error("not_signed_in");
      if (wasLiked) {
        const { error } = await (sb as any)
          .from("community_likes" as any)
          .delete()
          .eq("note_id", noteId)
          .eq("user_id", user.id);
        if (error) throw new Error(error.message);
      } else {
        const { error } = await (sb as any)
          .from("community_likes" as any)
          .upsert(
            { note_id: noteId, user_id: user.id },
            { onConflict: "note_id,user_id" },
          );
        if (error) throw new Error(error.message);
      }
    } catch {
      // revert
      setLiked(wasLiked);
      setCount((c) => c + (wasLiked ? 1 : -1));
    }
  }

  return (
    <Button variant={liked ? "default" : "outline"} size="sm" onClick={toggle}>
      <Heart className={`h-4 w-4 mr-1 ${liked ? "fill-current" : ""}`} />
      {count}
    </Button>
  );
}
