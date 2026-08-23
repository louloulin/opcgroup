import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MessageCircle, Share2, ArrowLeft, Eye } from "lucide-react";
import Link from "next/link";
import type { Metadata } from "next";
import { getCommunityNoteByIdSafe } from "@/lib/supabase/data-service";
import { NoteLikeButton } from "./NoteLikeButton";
export async function generateStaticParams() { return [{ id: "note-2" }, { id: "note-3" }, { id: "note-4" }, { id: "note-1" }]; }
/**
 * /community/[id] — server component, SSG-pre-rendered with real data.
 *
 * 为什么是 server component（不再是 "use client"）：
 *   1. output: "export" + dynamic [id] 必须有 generateStaticParams 把所有 ID 烤进 HTML
 *   2. 客户端 useEffect + apiFetch 链路在 App 模式下数据要等 JS 跑完才出，UX 差
 *   3. 改为 server 组件后，SSG 阶段 getReadClient() + admin fallback 拉真实 Supabase 数据
 *      → 烤进 out/community/[id]/index.html，Android 加载即见数据
 *
 * 互动部分（点赞）拆到 NoteLikeButton client 组件，仍走 apiFetch / Supabase 直连。
 */
export const dynamic = "force-static";
export const dynamicParams = false;

export default async function NoteDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const note = await getCommunityNoteByIdSafe(id);

  if (!note) {
    return (
      <div className="container mx-auto px-4 py-12 text-center">
        <h1 className="text-2xl font-bold mb-2">未找到该笔记</h1>
        <Button asChild>
          <Link href="/community">返回 Community</Link>
        </Button>
      </div>
    );
  }

  const cover = note.cover_image ?? note.images?.[0] ?? null;
  const tags = note.tags ?? [];
  const viewCount = note.view_count ?? 0;
  const likeCount = note.like_count ?? 0;
  const commentCount = note.comment_count ?? 0;

  return (
    <div className="container mx-auto px-4 py-6 sm:py-8 max-w-3xl">
      <Button asChild variant="ghost" size="sm" className="mb-4">
        <Link href="/community">
          <ArrowLeft className="h-4 w-4 mr-1" /> 返回 Community
        </Link>
      </Button>

      <Card>
        {cover && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={cover}
            alt={note.title ?? ""}
            className="w-full max-h-96 object-cover rounded-t-lg"
          />
        )}
        <CardHeader>
          {note.topic && (
            <Badge variant="secondary" className="w-fit mb-2">
              #{note.topic}
            </Badge>
          )}
          {note.title && (
            <CardTitle className="text-2xl">{note.title}</CardTitle>
          )}
          <div className="text-xs text-muted-foreground flex items-center gap-3 mt-2">
            <span>@{note.author_id}</span>
            <span className="inline-flex items-center gap-1">
              <Eye className="h-3 w-3" /> {viewCount}
            </span>
          </div>
        </CardHeader>
        <CardContent>
          <p className="whitespace-pre-wrap leading-relaxed text-sm">
            {note.body}
          </p>
          {tags.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-4 pt-4 border-t">
              {tags.map((t) => (
                <Badge key={t} variant="outline" className="text-xs">
                  #{t}
                </Badge>
              ))}
            </div>
          )}
          <div className="flex items-center gap-2 mt-6 pt-4 border-t">
            <NoteLikeButton noteId={id} initialCount={likeCount} />
            <Button variant="outline" size="sm" disabled>
              <MessageCircle className="h-4 w-4 mr-1" /> {commentCount}
            </Button>
            <Button variant="outline" size="sm">
              <Share2 className="h-4 w-4 mr-1" /> 分享
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const note = await getCommunityNoteByIdSafe(id);
  return {
    title: note?.title
      ? `${note.title} · Community`
      : "Community · 未找到",
  };
}
