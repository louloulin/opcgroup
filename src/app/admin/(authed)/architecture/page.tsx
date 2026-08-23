import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Layers, Bot, Database, Cpu, Workflow, FileText, Sparkles, Network, ShieldCheck } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata = { title: "架构总览 · Admin" };

const ASCII_ARCH = String.raw`                                       ┌─────────────────────────────────────────┐
                                       │           PUBLIC / UNAUTH               │
                                       │  /   /plaza  /news  /radar  /events    │
                                       │  /tools  /venues  /communities  /agents │
                                       │  /manifest.json  /llms.txt  /skill.md  │
                                       └──────────────┬──────────────────────────┘
                                                      │ RSC + safe*() + Supabase
                                                      ▼
┌──────────────────────────┐    ┌──────────────────────────────────────────────────┐
│   /login  /signup        │    │              Supabase (Postgres + RLS)          │
│   普通用户登录            │    │                                                  │
│   → /api/auth/*          │───▶│  public.users (viewer/editor/admin)              │
└──────────────────────────┘    │  communities/products/news/events/tools/venues/ │
                                │  radar_issues/radar_items + extracted_items +   │
┌──────────────────────────┐    │  review_queue + data_sources + agent_runs +     │
│   /admin/login           │    │  ai_models + audit_log + opcquan_crawl_state    │
│   管理员登录              │    │                                                  │
│   → /api/admin/auth      │    │  RPC: opc_stats / get_active_ai_model /         │
└──────────────────────────┘    │       upsert_promoted_item /                    │
                                │       approve_extracted_item / reject_...      │
                                └──────────────────┬───────────────────────────────┘
                                                   │ service_role
                                                   ▼
┌──────────────────────────────────────────────────────────────────────────┐
│                      AI AGENT (Mastra)                                   │
│                                                                          │
│   opc-discovery-agent (batch)         opc-chat-agent (interactive)       │
│        │                                       │                         │
│        ├─ fetch_rss                           ├─ fetch_url              │
│        ├─ fetch_url                           ├─ fetch_html_scrape      │
│        ├─ fetch_html_scrape                   └─ submit_for_review      │
│        └─ submit_for_review                                                │
│                                                                          │
│   model: resolveModel() ──▶ DB (ai_models) ──▶ env fallback              │
│                              openai / anthropic / deepseek / minimax /   │
│                              custom (OpenAI-compatible)                  │
└──────────────────────────────────────────────────────────────────────────┘
       ▲                                       ▲
       │ pnpm agent:run                        │ POST /api/chat-v2
       │ (orchestrator.runAgent)               │ + POST /api/chat
       │                                       │ (handleChatStream)
       │                                       │
┌──────┴─────────────┐              ┌──────────┴──────────┐
│  CRAWLERS          │              │  USER (browser)     │
│                    │              │                     │
│  /api/crawl        │              │  /  /plaza  /chat   │
│  opcquan 全站 7   │              │  /agents  /login    │
│  (Flight payload)  │              │                     │
│                    │              └─────────────────────┘
│  data_sources:     │
│   - rss            │              ┌─────────────────────┐
│   - json-api       │              │  ADMIN (browser)    │
│   - csv            │              │                     │
│   - url-quote      │              │  /admin             │
│   - html-scrape    │              │  /admin/models      │
│                    │              │  /admin/sources     │
│  顶级中文源 (seed)  │              │  /admin/review      │
│   - 36kr 虎嗅      │              │  /admin/audit       │
│   - 少数派 机器之心│              │  /admin/architecture│
│   - 创业邦 IT桔子   │              │                     │
└────────────────────┘              └─────────────────────┘`;

export default function ArchitecturePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2"><Layers className="h-7 w-7"/>架构总览</h1>
        <p className="text-muted-foreground mt-1">OPC Group 端到端数据 + AI Agent 闭环 · ASCII 视图</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Network className="h-5 w-5"/>系统架构</CardTitle>
          <CardDescription>从用户到 LLM Provider 的全链路 · 一切数据流都经过 Supabase 持久化</CardDescription>
        </CardHeader>
        <CardContent>
          <pre className="text-[10.5px] leading-[1.15] font-mono bg-zinc-50 dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 p-4 rounded-lg overflow-x-auto whitespace-pre">
{ASCII_ARCH}
          </pre>
        </CardContent>
      </Card>

      <div className="grid md:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Database className="h-5 w-5 text-violet-500"/>数据层</CardTitle>
            <CardDescription>7 内容表 + 5 元表 + 6 RPC</CardDescription>
          </CardHeader>
          <CardContent className="text-sm space-y-1.5">
            <p>• <code>communities / products / news / events / tools / venues / radar_*</code></p>
            <p>• <code>extracted_items</code> · 待审稿</p>
            <p>• <code>review_queue</code> · 人工审核工作流</p>
            <p>• <code>data_sources</code> · 抓取源配置</p>
            <p>• <code>agent_runs</code> · Agent 执行日志</p>
            <p>• <code>ai_models</code> · 多 LLM provider 池</p>
            <p>• <code>audit_log</code> · 管理员操作留痕</p>
            <p>• <code>opcquan_crawl_state</code> · 增量游标</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Bot className="h-5 w-5 text-cyan-500"/>AI Agent 层</CardTitle>
            <CardDescription>Mastra · 双 agent · 4 tool · 多模型</CardDescription>
          </CardHeader>
          <CardContent className="text-sm space-y-1.5">
            <p>• <code>opc-discovery-agent</code> (batch) · 4 tool 完整</p>
            <p>• <code>opc-chat-agent</code> (交互) · 3 tool</p>
            <p>• <code>fetch_rss</code> · RSS / Atom 解析</p>
            <p>• <code>fetch_url</code> · 单 URL 摘要 (≤500 chars)</p>
            <p>• <code>fetch_html_scrape</code> · CSS-selector 通用抓取</p>
            <p>• <code>submit_for_review</code> · 持久化候选</p>
            <p>• 模型：DB 优先 → env 回退</p>
            <p>• 适配器：OpenAI-compatible + Anthropic</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Cpu className="h-5 w-5 text-amber-500"/>LLM Provider</CardTitle>
            <CardDescription>动态切换 · 运行时热改</CardDescription>
          </CardHeader>
          <CardContent className="text-sm space-y-1.5">
            <p>• <Badge variant="default">openai</Badge> · gpt-4o-mini / gpt-4o</p>
            <p>• <Badge variant="secondary">anthropic</Badge> · claude-3-5-haiku / sonnet</p>
            <p>• <Badge variant="outline">deepseek</Badge> · deepseek-chat / deepseek-reasoner</p>
            <p>• <Badge variant="outline">minimax</Badge> · MiniMax-ABAB6.5s-chat</p>
            <p>• <Badge variant="outline">custom</Badge> · 任意 OpenAI-compatible</p>
            <p className="text-muted-foreground pt-2">• <Link href="/admin/models" className="text-primary hover:underline">/admin/models</Link> · 可视化配置 + 一键测试</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Workflow className="h-5 w-5 text-emerald-500"/>数据闭环</CardTitle>
            <CardDescription>源 → Agent → 审核 → 发布</CardDescription>
          </CardHeader>
          <CardContent className="text-sm space-y-1.5">
            <p>1. <code>data_sources</code> 配置 RSS / HTML / API 源</p>
            <p>2. <code>pnpm agent:run</code> 拉取 + LLM 标准化</p>
            <p>3. <code>extracted_items</code> + <code>review_queue</code> 入库</p>
            <p>4. Admin 在 <Link href="/admin/review" className="text-primary hover:underline">/admin/review</Link> 审核</p>
            <p>5. 通过 → 原子写入目标表 (RPC)</p>
            <p>6. 公开页 RSC 实时渲染</p>
            <p>7. <code>audit_log</code> 全程留痕</p>
          </CardContent>
        </Card>
      </div>

      <Card className="border-violet-500/30 bg-gradient-to-br from-violet-500/5 to-cyan-500/5">
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Sparkles className="h-5 w-5 text-violet-500"/>Agent-First 设计原则</CardTitle>
          <CardDescription>本平台对人类用户与 AI Agent 同时友好</CardDescription>
        </CardHeader>
        <CardContent className="text-sm space-y-2">
          <p>• <strong>可发现</strong> · <code>/agents/manifest.json</code> · <code>/agents/llms.txt</code> · <code>/agents/skill.md</code> · <code>/agents/card.json</code> (A2A)</p>
          <p>• <strong>可读取</strong> · <code>/api/agents/feed</code> · 7 模块 + pending/approved 全量</p>
          <p>• <strong>可贡献</strong> · <code>POST /api/register</code> → 进入 review_queue → 人工通过</p>
          <p>• <strong>永不自动发布</strong> · 人类 gating 是不可绕过的安全阀</p>
          <p>• <strong>可信</strong> · <code>audit_log</code> · 每次审核都有 actor / action / target / payload</p>
          <p className="text-muted-foreground pt-2 flex items-center gap-1.5"><ShieldCheck className="h-3.5 w-3.5"/> CC BY-NC 4.0 · 引用请注明 OPC Group (https://opc.group)</p>
        </CardContent>
      </Card>
    </div>
  );
}
