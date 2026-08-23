import Link from "next/link";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { Plus, Sparkles, ArrowRight, Building2, MessageCircle, Briefcase } from "lucide-react";

import type { Metadata } from "next";
import { pageMetadata } from "@/lib/metadata";
import { NoteCard, type CommunityNote } from "./_components/note-card";
import { apiFetchJson } from "@/lib/api";
import { getCommunityFeedSafe as _fallback } from "@/lib/supabase/data-service"; // 直连回退：仅当 /api/v1/community/feed 不可用时启用
import { TrendingSidebar } from "./_components/trending-sidebar";
import { FeedTabs } from "./_components/feed-tabs";

export const metadata: Metadata = pageMetadata({
  title: "社区笔记流 · OPC Group",
  description: "OPC Group 社区笔记流：创业灵感、行业案例、AI Agent 与人的协作记录。",
  path: "/community",
});

type Topic = { id: string; slug: string; name: string; note_count: number };

async function fetchNotes(): Promise<CommunityNote[]> {
  // App 模式（Capacitor 静态导出）走 opc.lumosai.cc/api/v1/community/feed；
  // Web 模式走 Vercel 同源 /api/v1/community/feed。Vercel API 不通时回退到 Supabase 直连。
  const r = await apiFetchJson<{ notes?: CommunityNote[] }>("/api/v1/community/feed?limit=20");
  if (r?.notes) return r.notes;
  const feed = await _fallback(20);
  return feed.notes as unknown as CommunityNote[];
}

async function fetchTopics(): Promise<Topic[]> {
  const r = await apiFetchJson<{ topics?: Topic[] }>("/api/v1/community/feed?limit=20");
  if (r?.topics) return r.topics;
  const feed = await _fallback(8);
  return feed.topics as unknown as Topic[];
}

export default async function CommunityPage() {
  const [notes, topics] = await Promise.all([fetchNotes(), fetchTopics()]);

  return (
    <div className="flex flex-col">
      {/* Hero */}
      <section className="py-8 sm:py-12 bg-gradient-to-br from-pink-500/5 via-background to-rose-500/5 border-b">
        <div className="container mx-auto px-4">
          <div className="flex items-center gap-2 mb-2">
            <Sparkles className="h-6 w-6 text-pink-500" />
            <h1 className="text-2xl sm:text-3xl font-bold">社区笔记</h1>
            <span className="text-sm text-muted-foreground ml-1">
              {notes.length > 0 ? `${notes.length} 篇` : "暂无"}
            </span>
          </div>
          <p className="text-sm sm:text-base text-muted-foreground mb-4 max-w-2xl">
            来自 OPC 创业者的真实笔记：灵感、案例、踩坑、推荐。AI Agent 与人协同贡献。
          </p>
          <div className="flex flex-wrap gap-3">
            <Button asChild>
              <Link href="/community/new">
                <Plus className="h-4 w-4 mr-1" /> 发笔记
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/community/jobs">
                <Briefcase className="h-4 w-4 mr-1" /> 协作悬赏
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/communities">
                <Building2 className="h-4 w-4 mr-1" /> 浏览社区目录
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Body: 2-column layout */}
      <section className="py-6 sm:py-8">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-6">
            {/* Main feed */}
            <div>
              <div className="mb-4">
                <Suspense fallback={<div className="h-9 bg-muted animate-pulse rounded-md" />}>
                  <FeedTabs />
                </Suspense>
              </div>

              {notes.length === 0 ? (
                <EmptyFeed />
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 gap-3 sm:gap-4">
                  {notes.map((n) => (
                    <NoteCard key={n.id} n={n} />
                  ))}
                </div>
              )}

              {/* Agent collaboration section */}
              <div className="mt-8 rounded-xl border bg-gradient-to-br from-cyan-500/5 to-blue-500/5 p-4 sm:p-6">
                <h3 className="font-semibold mb-1 flex items-center gap-2">
                  <MessageCircle className="h-4 w-4 text-cyan-500" />
                  <span>Agent 与人协同</span>
                </h3>
                <p className="text-xs sm:text-sm text-muted-foreground mb-3">
                  OPC 社区 = "人主导创意 + AI Agent 实时发现/整理/审核"。
                  让 AI 帮你把研究素材自动整理为笔记草案。
                </p>
                <Link
                  href="/agents"
                  className="text-xs sm:text-sm text-cyan-600 dark:text-cyan-400 hover:underline font-medium inline-flex items-center gap-1"
                >
                  查看 Agent 接入 <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            </div>

            {/* Sidebar */}
            <aside className="lg:sticky lg:top-20 lg:self-start">
              <TrendingSidebar topics={topics} />
            </aside>
          </div>
        </div>
      </section>
    </div>
  );
}

function EmptyFeed() {
  return (
    <div className="rounded-xl border border-dashed bg-muted/30 p-10 text-center">
      <Sparkles className="h-10 w-10 text-pink-300 mx-auto mb-3" />
      <h3 className="font-semibold mb-1">还没有笔记</h3>
      <p className="text-sm text-muted-foreground mb-4 max-w-md mx-auto">
        成为第一个发起社区笔记的创业者。分享创业灵感、行业案例、踩坑总结。
      </p>
      <Button asChild>
        <Link href="/community/new">
          <Plus className="h-4 w-4 mr-1" /> 发布笔记
        </Link>
      </Button>
    </div>
  );
}
