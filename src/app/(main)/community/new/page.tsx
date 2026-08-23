"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { ArrowLeft, Send, Hash } from "lucide-react";
import Link from "next/link";

export default function NewNotePage() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [topic, setTopic] = useState("");
  const [tags, setTags] = useState("");
  const [coverImage, setCoverImage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/community/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          author_id: "demo-user",
          title: title || null,
          body,
          topic: topic || null,
          cover_image: coverImage || null,
          tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
          visibility: "public",
        }),
      });
      if (!res.ok) {
        const j = await res.json();
        throw new Error(j.error ?? "发布失败");
      }
      const json = await res.json();
      router.push(`/community/${json.note.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setSubmitting(false);
    }
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-2xl">
      <Button asChild variant="ghost" size="sm" className="mb-4">
        <Link href="/community">
          <ArrowLeft className="h-4 w-4 mr-1" /> 返回 Community
        </Link>
      </Button>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Hash className="h-4 w-4" /> 发笔记
          </CardTitle>
          <p className="text-xs text-muted-foreground">分享你的灵感、案例、踩坑、推荐</p>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label htmlFor="cover">封面图 URL（可选）</Label>
              <Input
                id="cover"
                type="url"
                placeholder="https://..."
                value={coverImage}
                onChange={(e) => setCoverImage(e.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="title">标题（可选）</Label>
              <Input
                id="title"
                placeholder="一句话概括…"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="body">正文 *</Label>
              <Textarea
                id="body"
                rows={6}
                placeholder="分享你的想法、案例、问题…"
                value={body}
                onChange={(e) => setBody(e.target.value)}
                minLength={5}
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="topic">话题</Label>
                <Input
                  id="topic"
                  placeholder="例如: ai-agent"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="tags">标签 (逗号分隔)</Label>
                <Input
                  id="tags"
                  placeholder="踩坑, 教程, 案例"
                  value={tags}
                  onChange={(e) => setTags(e.target.value)}
                />
              </div>
            </div>

            {error && (
              <div className="text-sm text-red-500 bg-red-50 dark:bg-red-950/30 p-3 rounded">
                {error}
              </div>
            )}

            <div className="flex gap-2 pt-2">
              <Button type="submit" disabled={submitting} className="flex-1">
                <Send className="h-4 w-4 mr-1" />
                {submitting ? "发布中…" : "发布"}
              </Button>
              <Button asChild variant="outline" type="button">
                <Link href="/community">取消</Link>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
