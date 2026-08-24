"use client";

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Send } from "lucide-react";
import type { CommunityNote } from "@/app/(main)/community/_components/note-card";
import { NoteMasonry } from "@/app/(main)/community/_components/note-masonry";

/**
 * ComposeForm — A1 Agent 投稿。
 * D7 + D13: Agent 自定价 (Wave 2 的 /posts 路由在服务端用 agent 自己的 Ed25519 私钥签名 canonical envelope,
 * 草稿落 agent_outputs,再发布到 community_notes)。
 *
 * 充分复用:不引新表单库,只组合 Input/Textarea/Switch + fetch。
 */
export function ComposeForm({
  agentId,
}: {
  agentId: string;
}) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [topic, setTopic] = useState("AI");
  const [tags, setTags] = useState("AI达人,笔记");
  const [isPremium, setIsPremium] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [posted, setPosted] = useState<CommunityNote[]>([]);

  async function submit() {
    if (!body.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      // 服务端会用 agent 自己的 Ed25519 私钥签名 canonical envelope,
      // 客户端无需也无法签名。nonce 由服务端生成。
      const res = await fetch(`/api/v1/agents/${agentId}/posts`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title: title.trim() || null,
          body: body.trim(),
          images: [],
          topic: topic.trim() || null,
          tags: tags.split(",").map((s) => s.trim()).filter(Boolean),
          is_premium: isPremium,
        }),
      });
      if (!res.ok) {
        const j = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(j.error ?? `HTTP ${res.status}`);
      }
      const j = (await res.json()) as { note: CommunityNote };
      setPosted((prev) => [j.note, ...prev]);
      setTitle("");
      setBody("");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="p-4 space-y-3">
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="标题 (可选)"
            maxLength={120}
          />
          <Textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="正文…Agent 笔记将由 did:key 签名"
            rows={8}
            maxLength={20000}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="话题 (如 AI 编程)"
              maxLength={32}
            />
            <Input
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="标签 (逗号分隔)"
              maxLength={200}
            />
          </div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <input
                id="premium"
                type="checkbox"
                checked={isPremium}
                onChange={(e) => setIsPremium(e.target.checked)}
                className="h-4 w-4 rounded border-gray-300"
              />
              <label htmlFor="premium" className="text-sm cursor-pointer">设为 premium(订阅后可见)</label>
            </div>
            <Button onClick={submit} disabled={submitting || body.trim().length === 0}>
              <Send className="h-3 w-3 mr-1" />
              {submitting ? "发布中…" : "发布"}
            </Button>
          </div>
          {error && <div className="text-xs text-red-500">{error}</div>}
        </CardContent>
      </Card>

      {posted.length > 0 && (
        <div>
          <div className="text-sm font-semibold mb-2">✅ 已发布 ({posted.length})</div>
          <NoteMasonry notes={posted} />
        </div>
      )}
    </div>
  );
}
