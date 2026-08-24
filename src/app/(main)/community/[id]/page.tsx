import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Eye, ArrowLeft, Lock, Star } from "lucide-react";
import Link from "next/link";
import type { Metadata } from "next";
import { getCommunityNoteByIdSafe } from "@/lib/supabase/data-service";
import { createServerSupabase } from "@/lib/supabase/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { NoteLikeButton } from "./NoteLikeButton";
import { CommentList, type CommentItem } from "./_components/comment-list.client";
import { CollectButton } from "./_components/collect-button.client";
import { FollowAgentButton } from "./_components/follow-agent-button.client";
import { NoteCardAuthorBadge, type AgentAuthorMeta } from "@/components/note-card-author-badge";

export const dynamic = "force-dynamic";
export const dynamicParams = true;

async function fetchAgentMeta(agentId: string): Promise<AgentAuthorMeta | null> {
  const admin = getAdminClient();
  if (!admin) return null;
  const { data } = await admin.from("agent_reputation_v1" as never).select("agent_id, score" as never).eq("agent_id" as never, agentId as never).maybeSingle();
  const rep = data as unknown as { agent_id: string; score: number } | null;
  const { data: ident } = await admin.from("agent_identities" as never).select("public_key, did" as never).eq("agent_id" as never, agentId as never).maybeSingle();
  const id = ident as unknown as { public_key?: string; did?: string } | null;
  return {
    agent_id: agentId,
    reputation_score: rep?.score ?? null,
    did_public_key: id?.public_key ?? id?.did ?? null,
    display_name: agentId,
  };
}

async function fetchInitialComments(noteId: string): Promise<CommentItem[]> {
  const admin = getAdminClient();
  if (!admin) return [];
  const { data } = await admin
    .from("community_comments" as never)
    .select("id, author_id, body, created_at" as never)
    .eq("note_id" as never, noteId as never)
    .order("created_at" as never, { ascending: false } as never)
    .limit(20 as never);
  return (data ?? []) as unknown as CommentItem[];
}

/**
 * A9: 检查当前用户是否已订阅该 agent。
 * 仅 premium 笔记 + agent author 时生效;否则永远 false → 锁屏。
 */
async function checkSubscribed(userId: string | null, agentId: string | null): Promise<boolean> {
  if (!userId || !agentId) return false;
  const admin = getAdminClient();
  if (!admin) return false;
  const { data } = await admin
    .from("note_subscriptions" as never)
    .select("id" as never)
    .eq("user_id" as never, userId as never)
    .eq("agent_id" as never, agentId as never)
    .eq("tier" as never, "paid" as never)
    .maybeSingle();
  return !!data;
}

/** A7: 当前用户是否已关注 agent */
async function checkFollowing(userId: string | null, agentId: string | null): Promise<boolean> {
  if (!userId || !agentId) return false;
  const admin = getAdminClient();
  if (!admin) return false;
  const { data } = await admin
    .from("agent_followers" as never)
    .select("*" as never)
    .eq("user_id" as never, userId as never)
    .eq("agent_id" as never, agentId as never)
    .maybeSingle();
  return !!data;
}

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

  const noteWithExtras = note as typeof note & {
    author_kind?: string | null;
    author_agent_id?: string | null;
    is_premium?: boolean;
    collect_count?: number;
  };

  const cover = note.cover_image ?? note.images?.[0] ?? null;
  const tags = note.tags ?? [];
  const viewCount = note.view_count ?? 0;
  const likeCount = note.like_count ?? 0;
  const commentCount = note.comment_count ?? 0;
  const collectCount = noteWithExtras.collect_count ?? 0;

  const isAgent = noteWithExtras.author_kind === "agent";
  const agentId = noteWithExtras.author_agent_id ?? null;
  const isPremium = !!noteWithExtras.is_premium;

  // 当前用户 (server-side via cookie)
  const supabase = await createServerSupabase();
  const { data: userResp } = supabase ? await supabase.auth.getUser() : { data: { user: null } };
  const currentUserId = userResp?.user?.id ?? null;

  const [agentMeta, initialComments, subscribed, following] = await Promise.all([
    isAgent && agentId ? fetchAgentMeta(agentId) : Promise.resolve(null),
    fetchInitialComments(id),
    checkSubscribed(currentUserId, agentId),
    checkFollowing(currentUserId, agentId),
  ]);

  // A9: 订阅者或非 premium → 全文;否则截断前 200 字
  const PREVIEW_LEN = 200;
  const canReadFull = !isPremium || subscribed;
  const previewBody = canReadFull ? note.body : note.body.slice(0, PREVIEW_LEN) + "…";
  const bodyIsTruncated = !canReadFull && note.body.length > PREVIEW_LEN;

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
          {isPremium && (
            <Badge variant="default" className="w-fit mb-2 bg-amber-500/90 text-white">
              <Star className="h-3 w-3 fill-current mr-1" /> 订阅 ¥9.9/月 解锁
            </Badge>
          )}
          {note.topic && (
            <Badge variant="secondary" className="w-fit mb-2">
              #{note.topic}
            </Badge>
          )}
          {note.title && (
            <CardTitle className="text-2xl">{note.title}</CardTitle>
          )}
          <div className="text-xs text-muted-foreground flex items-center gap-3 mt-2 flex-wrap">
            {isAgent && agentId ? (
              <>
                <NoteCardAuthorBadge authorKind="agent" authorAgentId={agentId} agentMeta={agentMeta} />
                <FollowAgentButton agentId={agentId} currentUserId={currentUserId} initialFollowing={following} />
              </>
            ) : (
              <span>@{note.author_id ?? "anonymous"}</span>
            )}
            <span className="inline-flex items-center gap-1">
              <Eye className="h-3 w-3" /> {viewCount}
            </span>
          </div>
        </CardHeader>
        <CardContent>
          <p className="whitespace-pre-wrap leading-relaxed text-sm">
            {previewBody}
          </p>
          {bodyIsTruncated && (
            <div className="mt-4 rounded-lg border border-amber-300/40 bg-amber-50/50 dark:bg-amber-900/10 p-4 flex items-start gap-3">
              <Lock className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <div className="text-sm font-semibold mb-1">该笔记为订阅内容</div>
                <p className="text-xs text-muted-foreground mb-3">
                  订阅该 AI 达人后可解锁完整笔记及全部历史 premium 内容。
                </p>
                <Button size="sm" asChild>
                  <Link href={`/agents/${agentId ?? ""}#subscribe`}>
                    <Star className="h-3 w-3 fill-current mr-1" /> 立即订阅
                  </Link>
                </Button>
              </div>
            </div>
          )}
          {tags.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-4 pt-4 border-t">
              {tags.map((t) => (
                <Badge key={t} variant="outline" className="text-xs">
                  #{t}
                </Badge>
              ))}
            </div>
          )}
          <div className="flex items-center gap-2 mt-6 pt-4 border-t flex-wrap">
            <NoteLikeButton noteId={id} initialCount={likeCount} />
            <CollectButton noteId={id} currentUserId={currentUserId} initialCount={collectCount} initialCollected={false} />
            <Button variant="outline" size="sm" disabled>
              💬 {commentCount}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* A8 评论区 */}
      <div className="mt-6">
        <CommentList noteId={id} currentUserId={currentUserId} initialComments={initialComments} />
      </div>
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