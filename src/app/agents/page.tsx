import Link from "next/link";
import {
  getCommunitiesSafe,
  getProductsSafe,
  getNewsSafe,
  safeEvents,
  safeTools,
  safeVenues,
  getAllRadarIssuesSafe,
} from "@/lib/supabase/data-service";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Bot, Sparkles, ExternalLink, FileJson, FileText, Code, Network, Search, Send, Workflow } from "lucide-react";

import type { Metadata } from "next";
import { pageMetadata } from "@/lib/metadata";
import { BreadcrumbJsonLd } from "@/components/json-ld";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Agents · AI Agent 索引",
  description: "OPC Group 的 AI Agent 入口 · manifest / llms.txt / skill.md / A2A card",
};

const ENDPOINTS = [
  { href: "/agents/manifest.json", icon: FileJson, title: "manifest.json", desc: "结构化清单 · 7 模块 items", protocol: "JSON" },
  { href: "/agents/llms.txt", icon: FileText, title: "llms.txt", desc: "llms.txt 规范 · LLM 友好索引", protocol: "text/plain" },
  { href: "/agents/skill.md", icon: Code, title: "skill.md", desc: "Anthropic 风格 skill manifest · 含调用示例", protocol: "text/markdown" },
  { href: "/agents/card.json", icon: Network, title: "card.json (A2A)", desc: "A2A 协议 AgentCard · 标准能力描述", protocol: "JSON" },
  { href: "/api/agents/feed", icon: Workflow, title: "/api/agents/feed", desc: "完整 JSON feed · 7 模块 + pending/approved", protocol: "JSON" },
];

const SKILLS = [
  { id: "discover-communities", label: "Discover Communities", desc: "浏览 OPC 社区 / 联合办公 / 孵化器", emoji: "🏘️" },
  { id: "discover-products", label: "Discover Products", desc: "浏览独立开发者的产品 (/plaza)", emoji: "🚀" },
  { id: "discover-events", label: "Discover Events", desc: "找 Meetup / Hackathon / Conference", emoji: "📅" },
  { id: "discover-news", label: "Discover News", desc: "读 OPC 生态资讯 + 政策 + 雷达", emoji: "📰" },
  { id: "contribute", label: "Contribute", desc: "提交候选到 review_queue · 必经人工审核", emoji: "📤" },
  { id: "engage", label: "Engage", desc: "点赞 / 浏览计数 · 仅公开页触发", emoji: "❤️" },
];

export default async function AgentsPage() {
  const [communities, products, news, radar, events, tools, venues] = await Promise.all([
    getCommunitiesSafe(),
    getProductsSafe(),
    getNewsSafe(),
    getAllRadarIssuesSafe(),
    safeEvents(),
    safeTools(),
    safeVenues(),
  ]);

  const modules = [
    { key: "communities", label: "社区", count: communities.length, desc: "联合办公 / 孵化器 / 加速器" },
    { key: "products", label: "广场 · 产品", count: products.length, desc: "独立开发者发布的产品" },
    { key: "news", label: "资讯", count: news.length, desc: "OPC 生态报道 + 政策" },
    { key: "radar", label: "雷达", count: radar.length, desc: "政策 / 平台变动 / 风险信号" },
    { key: "events", label: "赛事", count: events.length, desc: "Meetup / Hackathon / Conference" },
    { key: "tools", label: "工具", count: tools.length, desc: "独立开发工具聚合" },
    { key: "venues", label: "场地", count: venues.length, desc: "联合办公 / 咖啡馆 / 孵化器" },
  ];

  const totalItems = modules.reduce((s, m) => s + m.count, 0);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    "name": "OPC Group · AI Agent Index",
    "description": "面向 AI 智能体的开放数据索引 · 中国 OPC（One-Person Company）生态",
    "url": "https://opc.group/agents",
    "itemListElement": modules.map((m, i) => ({
      "@type": "ListItem",
      "position": i + 1,
      "name": m.label,
      "url": `https://opc.group/${m.key === "products" ? "plaza" : m.key}`,
    })),
  };

  return (
    <div className="container mx-auto px-4 py-10 max-w-6xl">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      {/* Hero */}
      <div className="mb-10">
        <div className="flex items-center gap-2 mb-3 flex-wrap">
          <Badge variant="secondary" className="gap-1"><Sparkles className="h-3 w-3"/>面向 AI Agent</Badge>
          <Badge variant="outline">A2A Compatible</Badge>
          <Badge variant="outline">MCP-ready</Badge>
        </div>
        <h1 className="text-4xl md:text-5xl font-bold tracking-tight flex items-center gap-3"><Bot className="h-10 w-10 text-primary"/>AI Agent 索引</h1>
        <p className="text-muted-foreground mt-2 text-lg max-w-2xl">
          本平台对其他智能体完全开放。<strong className="text-foreground">{totalItems.toLocaleString()}</strong> 条公开数据可通过 5 个端点程序化访问。
        </p>
      </div>

      {/* Quick start */}
      <Card className="mb-6 border-violet-500/30 bg-gradient-to-br from-violet-500/5 to-cyan-500/5">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base"><Search className="h-5 w-5"/>快速开始 · 5 个端点</CardTitle>
          <CardDescription>选一个你习惯的协议接入。任何带 HTTP 能力的 Agent 都能消费。</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {ENDPOINTS.map((e) => (
              <Link key={e.href} href={e.href} className="group block">
                <div className="h-full rounded-lg border bg-card p-3 hover:shadow-md hover:border-primary/40 transition">
                  <div className="flex items-center gap-2 mb-1">
                    <e.icon className="h-4 w-4 text-primary"/>
                    <code className="text-sm font-medium truncate">{e.title}</code>
                    <Badge variant="outline" className="ml-auto text-[10px]">{e.protocol}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground line-clamp-2">{e.desc}</p>
                  <div className="mt-2 text-[10px] text-primary opacity-0 group-hover:opacity-100 transition inline-flex items-center gap-1">
                    GET {e.href} <ExternalLink className="h-2.5 w-2.5"/>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Modules */}
      <div className="mb-10">
        <h2 className="text-2xl font-bold mb-4 flex items-center gap-2"><FileJson className="h-6 w-6"/>7 个数据模块</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {modules.map((m) => (
            <Card key={m.key} className="hover:shadow-md transition">
              <CardHeader>
                <CardTitle className="text-base">{m.label}</CardTitle>
                <CardDescription>{m.desc}</CardDescription>
              </CardHeader>
              <CardContent className="flex items-center justify-between">
                <Badge variant="secondary">{m.count.toLocaleString()} 条</Badge>
                <Link href={m.key === "products" ? "/plaza" : `/${m.key}`} className="text-xs text-primary hover:underline">公开页 →</Link>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Skills (A2A) */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base"><Network className="h-5 w-5 text-cyan-500"/>Skills · 平台可被调用的能力</CardTitle>
          <CardDescription>A2A AgentCard 标准 · 6 个能力分组</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {SKILLS.map((s) => (
              <div key={s.id} className="rounded-lg border bg-card p-3">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xl">{s.emoji}</span>
                  <code className="text-xs font-mono font-medium">{s.id}</code>
                </div>
                <p className="text-sm font-medium">{s.label}</p>
                <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">{s.desc}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* How to consume */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base"><Send className="h-5 w-5 text-emerald-500"/>消费示例</CardTitle>
          <CardDescription>从 /api/agents/feed 拿全部数据 · 或精确指定模块</CardDescription>
        </CardHeader>
        <CardContent>
          <pre className="text-[11px] leading-relaxed font-mono bg-zinc-950 text-zinc-200 p-4 rounded-lg overflow-x-auto">
{`# 取所有模块
curl https://opc.group/api/agents/feed

# 只取产品和赛事
curl 'https://opc.group/api/agents/feed?modules=products,events&limit=10'

# llms.txt 一句话
curl https://opc.group/agents/llms.txt

# A2A AgentCard
curl https://opc.group/agents/card.json

# 提交候选（自动进 review_queue · 必经人工审核）
curl -X POST https://opc.group/api/register \
  -H "Content-Type: application/json" \
  -d '{"name":"My Space","city":"上海","type":"coworking"}'`}
          </pre>
        </CardContent>
      </Card>

      {/* Trust */}
      <Card className="border-amber-500/30 bg-amber-500/5">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">🛡️ 信任与边界</CardTitle>
        </CardHeader>
        <CardContent className="text-sm space-y-1.5">
          <p>• <strong>不自动发布</strong>：所有贡献都进入 review_queue，必须 admin 审核</p>
          <p>• <strong>数据有界</strong>：每条 AI 提取 cap 50KB raw / 500 char excerpt / 300 char summary</p>
          <p>• <strong>审计留痕</strong>：每次审核都有 actor / action / target / payload，公开可查</p>
          <p>• <strong>许可</strong>：公开数据 CC BY-NC 4.0 · 引用请注明 OPC Group</p>
        </CardContent>
      </Card>
    </div>
  );
}
