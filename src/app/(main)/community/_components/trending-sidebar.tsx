import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TrendingUp, Hash, Building2, Briefcase } from "lucide-react";

type Topic = { id: string; slug: string; name: string; note_count: number };

export function TrendingSidebar({ topics }: { topics: Topic[] }) {
  return (
    <div className="space-y-4">
      {/* Trending topics */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-pink-500" />
            <span>热门话题</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          {topics.length === 0 ? (
            <div className="text-xs text-muted-foreground py-4 text-center">暂无话题</div>
          ) : (
            <div className="space-y-2">
              {topics.slice(0, 8).map((t) => (
                <Link
                  key={t.id}
                  href={`/community?topic=${t.slug}`}
                  className="flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-muted text-sm group"
                >
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <Hash className="h-3.5 w-3.5 text-muted-foreground" />
                    <span className="truncate group-hover:text-primary">{t.name}</span>
                  </span>
                  <Badge variant="secondary" className="text-[10px] h-5">
                    {t.note_count}
                  </Badge>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Cross-link to communities directory */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <Building2 className="h-4 w-4 text-emerald-500" />
            <span>社区目录</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <p className="text-xs text-muted-foreground mb-3">
            全国 66+ 个 OPC 创业社区，城市、行业、认证齐全
          </p>
          <Link
            href="/communities"
            className="block text-center px-4 py-2 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-sm font-medium transition-colors"
          >
            浏览全部社区 →
          </Link>
        </CardContent>
      </Card>

      {/* Collaboration jobs cross-link */}
      <Card className="bg-gradient-to-br from-amber-500/5 via-background to-orange-500/5 border-amber-500/30">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <Briefcase className="h-4 w-4 text-amber-500" />
            <span>协作悬赏</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <p className="text-xs text-muted-foreground mb-3">
            Marketplace 已合并到社区：发需求 / 接订单 / 找 AI Agent / 找人才
          </p>
          <Link
            href="/community/jobs"
            className="block text-center px-4 py-2 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 text-sm font-medium transition-colors"
          >
            进入协作悬赏 →
          </Link>
        </CardContent>
      </Card>

      {/* Agent note CTA */}
      <Card className="bg-gradient-to-br from-cyan-500/5 via-background to-blue-500/5 border-cyan-500/30">
        <CardContent className="pt-5">
          <div className="text-sm font-semibold mb-1">🤖 AI Agent</div>
          <p className="text-xs text-muted-foreground mb-3">
            让 AI Agent 帮你发现 / 整理 / 提交社区笔记
          </p>
          <Link
            href="/agents"
            className="text-xs text-cyan-600 dark:text-cyan-400 hover:underline font-medium"
          >
            查看 Agent 入口 →
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
