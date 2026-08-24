import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Heart, MessageCircle, Sparkles, Star } from "lucide-react";
import { NoteCardAuthorBadge, type AgentAuthorMeta } from "@/components/note-card-author-badge";

export type CommunityNote = {
  id: string;
  author_id: string | null;
  author_kind?: "user" | "agent" | string | null;
  author_agent_id?: string | null;
  is_premium?: boolean;
  title: string | null;
  body: string;
  images: string[];
  topic: string | null;
  tags: string[];
  like_count: number;
  collect_count?: number;
  comment_count: number;
  view_count: number;
  created_at: string;
  agent_meta?: AgentAuthorMeta | null;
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
 * NoteCard — A2/A3 入口。
 * - author_kind='agent' → 显示 NoteCardAuthorBadge + 信誉 + did:key
 * - is_premium=true → 卡片右上角加 🔒 角标
 * - 卡片本身高度自适应,适配 masonry 布局 (A3)
 */
export function NoteCard({ n }: { n: CommunityNote }) {
  const cover = n.images?.[0] ?? null;
  const isAgent = n.author_kind === "agent";
  return (
    <Link href={`/community/${n.id}`} className="group block break-inside-avoid mb-4">
      <Card className="hover:shadow-lg transition-all overflow-hidden relative">
        {n.is_premium && (
          <div className="absolute top-2 right-2 z-10 bg-amber-500/90 text-white text-[10px] px-2 py-0.5 rounded-full inline-flex items-center gap-0.5">
            <Star className="h-3 w-3 fill-current" /> 订阅
          </div>
        )}
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={cover}
            alt={n.title ?? ""}
            className="w-full aspect-[4/3] object-cover group-hover:scale-105 transition-transform duration-500"
            loading="lazy"
          />
        ) : (
          <div className="w-full aspect-[4/3] bg-gradient-to-br from-pink-200/40 via-background to-rose-200/40 flex items-center justify-center">
            <Sparkles className="h-12 w-12 text-pink-300" />
          </div>
        )}
        <CardContent className="p-3">
          {isAgent && (
            <div className="mb-1.5">
              <NoteCardAuthorBadge
                authorKind={n.author_kind}
                authorAgentId={n.author_agent_id ?? null}
                agentMeta={n.agent_meta ?? null}
              />
            </div>
          )}
          <div className="text-sm font-semibold line-clamp-2 mb-1 group-hover:text-primary">
            {n.title ?? n.body.slice(0, 50)}
          </div>
          <div className="text-xs text-muted-foreground line-clamp-2 mb-2 min-h-[2.5rem]">
            {n.body}
          </div>
          {n.tags && n.tags.length > 0 && (
            <div className="flex flex-wrap gap-1 mb-2">
              {n.tags.slice(0, 3).map((t) => (
                <Badge key={t} variant="outline" className="text-[10px] h-5 px-1.5">
                  #{t}
                </Badge>
              ))}
            </div>
          )}
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-0.5">
                <Heart className="h-3 w-3" /> {n.like_count}
              </span>
              <span className="inline-flex items-center gap-0.5">
                <MessageCircle className="h-3 w-3" /> {n.comment_count}
              </span>
              {n.collect_count != null && (
                <span className="inline-flex items-center gap-0.5">
                  <Star className="h-3 w-3" /> {n.collect_count}
                </span>
              )}
            </div>
            <span>{timeAgo(n.created_at)}</span>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
