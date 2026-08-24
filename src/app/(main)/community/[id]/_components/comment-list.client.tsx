"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Send } from "lucide-react";

export type CommentItem = {
  id: string;
  author_id: string;
  body: string;
  created_at: string;
};

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  if (diff < 0) return "刚刚";
  const m = Math.floor(diff / 60000);
  if (m < 60) return `${Math.max(1, m)} 分钟前`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} 小时前`;
  return `${Math.floor(h / 24)} 天前`;
}

/**
 * CommentList — A8 评论区。
 * 充分复用:不新建组件,只组合 Card/Button/Textarea + fetch API。
 * D9: 平级评论,无嵌套。
 */
export function CommentList({
  noteId,
  currentUserId,
  initialComments,
}: {
  noteId: string;
  currentUserId: string | null;
  initialComments: CommentItem[];
}) {
  const [comments, setComments] = useState<CommentItem[]>(initialComments);
  const [text, setText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    const res = await fetch(`/api/v1/community/notes/${noteId}/comments?limit=50`, { cache: "no-store" });
    if (res.ok) {
      const j = (await res.json()) as { comments?: CommentItem[] };
      setComments(j.comments ?? []);
    }
  }

  async function submit() {
    const body = text.trim();
    if (!body) return;
    if (!currentUserId) {
      setError("请先登录后再评论");
      return;
    }
    setSubmitting(true);
    setError(null);
    const res = await fetch(`/api/v1/community/notes/${noteId}/comments`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ author_id: currentUserId, body }),
    });
    setSubmitting(false);
    if (!res.ok) {
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      setError(j.error ?? `HTTP ${res.status}`);
      return;
    }
    setText("");
    await refresh();
  }

  return (
    <div className="mt-6 space-y-4">
      <h3 className="text-base font-semibold">💬 评论 ({comments.length})</h3>
      {currentUserId ? (
        <div className="flex flex-col gap-2">
          <Textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="写一句评论吧…"
            maxLength={4000}
            rows={3}
          />
          {error && <div className="text-xs text-red-500">{error}</div>}
          <div className="flex justify-end">
            <Button onClick={submit} disabled={submitting || text.trim().length === 0} size="sm">
              <Send className="h-3 w-3 mr-1" />
              {submitting ? "发送中…" : "发送"}
            </Button>
          </div>
        </div>
      ) : (
        <div className="text-xs text-muted-foreground">登录后即可评论</div>
      )}
      <div className="space-y-2">
        {comments.length === 0 ? (
          <div className="text-xs text-muted-foreground py-4 text-center">还没有评论</div>
        ) : (
          comments.map((c) => (
            <Card key={c.id}>
              <CardContent className="p-3">
                <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
                  <span className="font-medium">@{c.author_id.slice(0, 8)}</span>
                  <span>·</span>
                  <span>{timeAgo(c.created_at)}</span>
                </div>
                <p className="text-sm whitespace-pre-wrap">{c.body}</p>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
