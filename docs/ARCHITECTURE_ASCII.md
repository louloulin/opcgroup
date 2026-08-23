# OPC Group — ANSI 架构图（基于 Mastra 能力复用）

> ASCII 文本架构图，覆盖 25+ 公开页 / 23 admin 页 / AI Agent 自学习 / Mastra 工具链。
> 配合 [`MASTRA_TOPLEVEL_DESIGN.md`](./MASTRA_TOPLEVEL_DESIGN.md) 食用。

## 1. 全栈鸟瞰（One-Page Mental Model）

```
┌────────────────────────────────────────────────────────────────────────────┐
│                          🌐  VERCEL EDGE (opc-group-*.vercel.app)         │
│   ┌──────────────────────────────────────────────────────────────────┐    │
│   │   Next.js 16.2 (Turbopack) + React 19                             │    │
│   │   ┌──────────────────────┐  ┌──────────────────────────────┐    │    │
│   │   │  25+ 公开页面         │  │   23 admin 页面（带 sidebar） │    │    │
│   │   │  /(main) 路由组        │  │   /(authed) 路由组            │    │    │
│   │   │  - /  /plaza          │  │   - /admin 仪表盘             │    │    │
│   │   │  - /radar /news       │  │   - /admin/sources /review    │    │    │
│   │   │  - /communities       │  │   - /admin/agent /runs        │    │    │
│   │   │  - /agents /tools     │  │   - /admin/architecture       │    │    │
│   │   │  - /profile /u/[id]   │  │   - /admin/models /audit      │    │    │
│   │   └─────────┬─────────────┘  └────────────┬─────────────────┘    │    │
│   │             │                             │                       │    │
│   │             ▼                             ▼                       │    │
│   │   ┌─────────────────────────────────────────────────────────┐    │    │
│   │   │  Server Actions + Route Handlers (src/app/api/*)         │    │    │
│   │   │  /api/auth/*  /api/admin/*  /api/agents/*  /api/chat     │    │    │
│   │   └─────────┬───────────────────────────────────────────────┘    │    │
│   └─────────────┼────────────────────────────────────────────────────┘    │
└─────────────────┼──────────────────────────────────────────────────────────┘
                  │
       ┌──────────┴──────────┐
       ▼                     ▼
┌─────────────────┐    ┌────────────────────────────────────────────┐
│  Supabase       │    │  🤖  Mastra 运行时（Node side, server only）  │
│  PostgREST      │    │  ┌──────────────────────────────────────┐  │
│  + Auth + RLS   │    │  │  src/mastra/index.ts                  │  │
│  + pgvector     │    │  │   - opc-curator-agent  (主智能体)      │  │
│  + Storage      │    │  │   - 4 workflows:                      │  │
│  ┌───────────┐  │    │  │     • curator-pipeline (curator)     │  │
│  │ 18 张表   │◀─┼────┼──┤     • score-content (LLM 评分)        │  │
│  │ + RLS     │  │    │  │     • selector-learner (自学习)       │  │
│  └───────────┘  │    │  │     • normalize (字段守卫)            │  │
│  yy...supabase  │    │  └────────┬─────────────────────────────┘  │
│  .co            │    │           │                                │
└─────────────────┘    │           ▼                                │
                        │  ┌──────────────────────────────────────┐ │
                        │  │  @mastra/core 1.45                  │ │
                        │  │  @mastra/memory 1.21 (语义记忆)      │ │
                        │  │  @mastra/rag 2.3    (RAG)            │ │
                        │  │  @mastra/pg 1.14    (PG store)       │ │
                        │  │  @mastra/mcp 1.12   (工具协议)        │ │
                        │  │  @mastra/ai-sdk 1.4 (Vercel AI 桥)  │ │
                        │  └────────┬─────────────────────────────┘ │
                        └───────────┼────────────────────────────────┘
                                    │
                ┌───────────────────┼─────────────────────┐
                ▼                   ▼                     ▼
        ┌─────────────┐     ┌────────────────┐    ┌─────────────────┐
        │  LLM 路由    │     │  数据源采集器    │    │  工具层         │
        │ DeepSeek    │     │ src/lib/agent/ │    │ src/mastra/     │
        │  / GPT-4o  │     │ - orchestrator │    │  tools/         │
        │  / 智谱     │     │ - curator      │    │  - fetch-rss    │
        │ (admin 配置) │     │ - selector-    │    │  - fetch-html   │
        │             │     │   learner      │    │  - fetch-json   │
        └─────────────┘     │ - normalize    │    │  - fetch-csv    │
                            │ - memory       │    │  - score-content│
                            │ - chat-history │    └─────────────────┘
                            └────┬───────────┘
                                 │
                                 ▼
                    ┌────────────────────────────┐
                    │  data_sources (30+ 真实源) │
                    │  - rss / json-api / csv    │
                    │  - html-scrape / flight    │
                    │  - 政策 / 城市 / 活动 / 工具│
                    └────────────────────────────┘
```

## 2. AI Agent 自学习闭环（`/admin/agent` 可视化）

```
                        ┌────────────────────┐
                        │  用户触发 (admin)   │
                        │  - /admin/agent/run│
                        │  - cron (vercel.json)│
                        └──────────┬─────────┘
                                   ▼
        ┌─────────────────────────────────────────────────┐
        │  orchestrator.ts                                 │
        │  ┌─────────────┐  ┌─────────────┐  ┌──────────┐ │
        │  │  并发=8      │  │ 超时 30s/源 │  │ 整体 90s │ │
        │  └──────┬──────┘  └──────┬──────┘  └────┬─────┘ │
        └─────────┼────────────────┼────────────────┼──────┘
                  ▼                ▼                ▼
        ┌──────────────┐  ┌──────────────┐  ┌──────────────┐
        │ 源: RSS      │  │ 源: HTML     │  │ 源: JSON     │
        │ (CSDN/36氪)  │  │ (政府站)     │  │ (产品 API)   │
        └──────┬───────┘  └──────┬───────┘  └──────┬───────┘
               │                 │                 │
               └────────────────┬┴─────────────────┘
                                ▼
        ┌─────────────────────────────────────────────────┐
        │  normalize.ts  (字段守卫：空串→undefined)        │
        │  - image / author / published_at 校验           │
        │  - URL 短链 regex 解链                          │
        └────────────────────┬────────────────────────────┘
                             ▼
        ┌─────────────────────────────────────────────────┐
        │  score-content.ts  (LLM 评分 + 去重)            │
        │  - 传入"近 5 条相似"上下文                        │
        │  - 评分 0-1，阈值 ≥ 0.7 才入库                   │
        │  - 提取 assets：图片 / 链接 / 视频               │
        └────────────────────┬────────────────────────────┘
                             ▼
        ┌─────────────────────────────────────────────────┐
        │  selector-learner.ts  (自学习核心)                │
        │  - 记录每个 source 的 selector 成功率           │
        │  - 失败 3 次 → 自动 disable 24h                 │
        │  - 旋转 selector 写入 itemSelector 字段         │
        │  - feedback: review_queue approve/reject        │
        └────────────────────┬────────────────────────────┘
                             ▼
              ┌──────────────┴──────────────┐
              ▼                             ▼
   ┌────────────────────┐         ┌────────────────────┐
   │  extracted_items    │         │  review_queue       │
   │  (L1 暂存)          │         │  (待人工审核)        │
   └─────────┬──────────┘         └──────────┬─────────┘
             │                                 │
             │  approve_extracted_item()        │
             └────────────────┬────────────────┘
                              ▼
                ┌──────────────────────────┐
                │  7 张目标表 (PostgreSQL)  │
                │  communities / products  │
                │  news / radar / events   │
                │  tools / venues          │
                └──────────────────────────┘
```

## 3. Mastra 能力复用映射（已在用的 6 个包）

```
┌─────────────────────────────────────────────────────────────────────┐
│  @mastra/core 1.45     →  Agent / Workflow / Tool 基类            │
│  @mastra/memory 1.21   →  对话历史 + 语义检索（pgvector）          │
│  @mastra/rag 2.3       →  文档分块 + 嵌入                          │
│  @mastra/pg 1.14       →  PostgreSQL 存储后端（Supabase 直连）     │
│  @mastra/mcp 1.12      →  工具协议（暴露 /api/mcp 给外部）         │
│  @mastra/ai-sdk 1.4    →  桥接 Vercel AI SDK（流式响应）          │
└─────────────────────────────────────────────────────────────────────┘

4 个已注册 Workflows:
  curator-pipeline  ── 主编排（orchestrator → normalize → score → learn → persist）
  score-content     ── 独立可调用的 LLM 评分
  selector-learner  ── 独立可调用的选择器自学习
  normalize         ── 字段守卫（任何 tool 写入前必走）

1 个主 Agent:
  opc-curator-agent ──  监督整个流水线，可对话调试
```

## 4. 数据流时序（一条 RSS → 上线 30 秒）

```
T+0s    admin 触发 /admin/agent/run
T+0.1s  orchestrator 取出 enabled sources
T+0.5s  8 个并发任务分发（每个源一个）
T+2s    RSS XML 解析完成 (平均)
T+2.5s  normalize: 空字段清理 + URL 解链
T+4s    score-content: LLM 评分 1.5s × 8 并发 = 总 4s
T+5s    selector-learner: 写入命中率（如果新选择器）
T+6s    extracted_items 批量 INSERT
T+7s    review_queue 自动创建 status=pending
T+30s   admin 看到 admin/agent 页刷新：1 run, 8 sources, 24 items
```

## 5. 部署架构（Vercel + Supabase 双生产）

```
        ┌──────────────┐
        │  GitCode      │
        │  gitcode.com  │  ←──── push (publish.sh 自动 keychain 加载)
        │  /lumosaigroup│
        │  /opcgroup    │
        └──────┬───────┘
               │ git push
               ▼
        ┌──────────────┐
        │  Vercel      │
        │  729883852-  │  ←──── vercel deploy --prod (publish.sh)
        │  qqcoms-     │
        │  projects    │
        │  (team scope)│
        └──────┬───────┘
               │ edge SSR
               ▼
   ┌────────────────────────┐         ┌─────────────────────┐
   │ opc-group-ehw7gketm-   │  ◀──── │ 用户访问 (Vercel)    │
   │ 729883852-qqcoms-      │         │ *.vercel.app        │
   │ projects.vercel.app    │         └─────────────────────┘
   └────────┬───────────────┘
            │  PostgREST
            ▼
   ┌────────────────────────┐         ┌─────────────────────┐
   │ Supabase               │  ◀──── │ 外部 admin/ops      │
   │ yyllpcnzpxzhbhrconvm   │         │                     │
   │ .supabase.co           │         └─────────────────────┘
   └────────────────────────┘
            ▲
            │ 写
   ┌────────┴───────────────┐
   │ VPS (opcquan.com)      │  ←── 独立维护，不在 opc-group 仓
   │ 用户生产域名             │
   └────────────────────────┘
```

> **关键约束**：`Vercel deploy = *.vercel.app 更新`，**不等于** opcquan.com 更新。每次发布后用 `vercel ls opc-group` 拿 alias URL，curl 7 路由确认 200。
