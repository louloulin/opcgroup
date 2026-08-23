"use client";

import { useState, useTransition } from "react";
import { Heart } from "lucide-react";
import { apiFetch } from "@/lib/api";

export function LikeButton({ productId, initialLikes }: { productId: string; initialLikes: number }) {
  const [likes, setLikes] = useState(initialLikes);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const onLike = () => {
    setError(null);
    const prev = likes;
    setLikes(prev + 1);
    startTransition(async () => {
      try {
        const res = await apiFetch(`/api/products/${productId}/like`, {
          method: "POST",
        });
        const r = (await res.json()) as { ok: boolean; data?: { likes: number }; error?: string };
        if (!r.ok) {
          setLikes(prev);
          setError(r.error || `HTTP ${res.status}`);
        } else {
          setLikes(r.data?.likes ?? prev);
        }
      } catch (e) {
        setLikes(prev);
        setError(e instanceof Error ? e.message : "未知错误");
      }
    });
  };

  return (
    <button
      type="button"
      onClick={onLike}
      disabled={pending}
      className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-red-500 transition-colors disabled:opacity-50"
      aria-label="点赞"
      title={error || "点赞"}
    >
      <Heart className="w-3.5 h-3.5" />
      <span>{likes}</span>
    </button>
  );
}
