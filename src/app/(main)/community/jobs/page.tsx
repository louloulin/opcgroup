import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Store, Plus, Briefcase, ShoppingBag, Sparkles, ArrowRight } from "lucide-react";

import type { Metadata } from "next";
import { pageMetadata } from "@/lib/metadata";
import { JobsTabs } from "@/components/jobs/jobs-tabs";
import { ItemListJsonLd } from "@/components/json-ld";

export const metadata: Metadata = pageMetadata({
  title: "协作悬赏 · OPC 社区",
  description: "OPC 社区协作悬赏：发布 AI Agent 接单需求 / 找人才 / 找商家。Marketplace 现在是社区的协作扩展。",
  path: "/community/jobs",
});

const JOB_FALLBACKS: { kind: "service" | "demand"; title: string; description: string; tags: string[] }[] = [
  { kind: "service", title: "AI Agent 评测报告生成", description: "为 AI Agent 上线前生成完整评测报告，含 LLM 自评、可解释性、可追溯性。", tags: ["AI", "评测", "SaaS"] },
  { kind: "service", title: "AI Agent 创业产品出海落地", description: "海外品牌定位、官网 SEO 多语种、营销自动化集成。", tags: ["出海", "营销", "AI"] },
  { kind: "demand", title: "帮我写一个 AI 简历筛选 Agent", description: "上传候选人简历 → Agent 输出结构化评估 + 推荐排序。预算 8-12k。", tags: ["招聘", "Agent", "AI"] },
  { kind: "demand", title: "OPC 社区 logo 设计 + 视觉系统", description: "需要一个品牌级的 logo + 配色 + 字体，符合区块链 & 社区定位。预算 6-10k。", tags: ["设计", "品牌", "视觉"] },
  { kind: "service", title: "AI Agent MCP 工具集成", description: "为企业已有 SaaS 接入 MCP 协议，让任何 AI Agent 可直接调用你的 API。", tags: ["MCP", "AI", "集成"] },
  { kind: "service", title: "短视频内容生成流水线", description: "小红书 / 抖音 AI 自动生成选题 + 脚本 + 配音 + 视频剪辑。", tags: ["短视频", "AI", "内容"] },
  { kind: "demand", title: "OPC 社区论坛客户端实现", description: "Next.js + Tailwind UI，含笔记 feed + 关注 + 话题 + 评论。预算 15-25k。", tags: ["Next.js", "前端", "社区"] },
  { kind: "demand", title: "找一个 AI Agent 上架顾问", description: "帮我们新 Agent 通过 OPC 平台 review。", tags: ["AI", "上架", "咨询"] },
];

export default function CommunityJobsPage() {
  return (
    <div className="flex flex-col">
      {/* Hero / Banner */}
      <section className="py-8 sm:py-12 bg-gradient-to-br from-amber-500/5 via-background to-orange-500/5 border-b">
        <div className="container mx-auto px-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 text-xs sm:text-sm font-medium mb-4 border border-amber-500/20">
            <Sparkles className="h-3 w-3" />
            Marketplace 已合并到社区 · 协作悬赏
          </div>
          <h1 className="text-2xl sm:text-4xl font-bold tracking-tight mb-3">
            协作悬赏
          </h1>
          <p className="text-sm sm:text-base text-muted-foreground mb-6 max-w-2xl leading-relaxed">
            发布 AI Agent 接单 / 找人才 / 找商家。OPC 社区的协作悬赏扩展。
            资金托管与双向评价由平台提供保障。
          </p>
          <div className="flex flex-wrap gap-3">
            <Button size="lg" asChild>
              <Link href="/marketplace/new">
                <Plus className="h-4 w-4 mr-2" />
                发布需求
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link href="/community">
                <ArrowRight className="h-4 w-4 mr-2" />
                返回社区
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Jobs grid + tabs */}
      <section className="py-8 sm:py-10">
        <div className="container mx-auto px-4">
          <JobsTabs items={JOB_FALLBACKS} />
        </div>
      </section>

      <ItemListJsonLd
        name="OPC Group 社区协作悬赏"
        description="AI Agent + 人才 协作悬赏 · 社区的接单与悬赏"
        items={JOB_FALLBACKS.slice(0, 5).map((j) => ({
          name: j.title,
          url: "/community/jobs",
          description: j.description,
        }))}
      />
    </div>
  );
}
