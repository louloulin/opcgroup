# OPC Group v4.0 · 大统一架构蓝图

```
┌───────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                      OPC Group v4.0 · Mastra 顶级 AI Agent                                │
│                                    "自学习 · 自适应 · 多模态 · 语义检索 · 对外开放"                         │
├───────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│                                                                                                           │
│  ┌── 前端层 ──┐    ┌── 网关 / API ──┐    ┌─────────────── 三层 Agent 核心 ───────────────┐                │
│  │            │    │                │    │                                               │                │
│  │ 公开站点   │    │  /api/chat    │    │  ┌───────────────────────────────────────────┐ │                │
│  │ ├ /news    │    │  /api/mcp     │    │  │  L1  OPC Discovery Agent (升级)           │ │                │
│  │ ├ /radar   │    │  /api/admin/* │    │  │                                           │ │                │
│  │ ├ /plaza   │    │                │    │  │  6 tools + memory + self-learning:       │ │                │
│  │ ├ /comm…   │    │  Mastra        │    │  │  ├─ fetch_rss          ├─ extract_assets │ │                │
│  │ ├ /tools   │    │  Client API    │    │  │  ├─ fetch_url          ├─ learn_selector │ │ ★ NEW
│  │ └ /events  │    │  SSE stream    │    │  │  ├─ fetch_html_scrape ├─ vector_query   │ │                │
│  │            │    │                │    │  │  └─ submit_for_review                   │ │                │
│  │ Admin 后台 │    │  NextAuth       │    │  │                                           │ │                │
│  │ ├ /admin   │    │  Supabase      │    │  │  ◎ Attempt 1-3: selector_candidates 轮换  │ │                │
│  │ │  /login  │    │  Auth          │    │  │  ◎ Attempt 4: fetch HTML → LLM 反推 CSS   │ │                │
│  │ │  /review │    │                │    │  │    → cheerio 验证 ≥3 命中 → write back    │ │                │
│  │ │  /content│    │                │    │  │    → data_sources.config.selectors_learned │ │                │
│  │ │  /sources│    │                │    │  │    → agent_memory (learned)               │ │                │
│  │ │  /models │    │                │    │  └──────────────────┬────────────────────────┘ │                │
│  │ │  /agent  │    │                │    │                     │ 候选内容                    │                │
│  │ ├ /mcp     │    │                │    │                     ▼                           │                │
│  │ └ /radar   │    │                │    │  ┌───────────────────────────────────────────┐ │                │
│  │            │    │                │    │  │  L2  OPC Curator Agent (NEW)              │ │                │
│  └────────────┘    │                │    │  │                                           │ │                │
│                    │                │    │  │  ├─ scoreContent    (质量分 0-10)         │ │                │
│  ┌── Headless ──┐  │                │    │  │  ├─ dedupeContent   (Jaccard+URL 去重)   │ │                │
│  │              │  │                │    │  │  ├─ classifyContent (news/community/…)    │ │                │
│  │  MCP Server  │  │                │    │  │  └─ enrichContent   (AI 摘要+标签+SEO)   │ │                │
│  │  ├ 暴露 OPC  │  │                │    │  │                                           │ │                │
│  │  │  全站数据 │  │                │    │  │  输出: 结构化 JSON → review_queue          │ │                │
│  │  ├ SSE 流    │  │                │    │  └──────────────────┬────────────────────────┘ │                │
│  │  └ 外部消费  │  │                │    │                     │ 已策展内容                  │                │
│  │              │  │                │    │                     ▼                           │                │
│  │  MCP Client  │  │                │    │  ┌───────────────────────────────────────────┐ │                │
│  │  ├ GitHub    │  │                │    │  │  L3  OPC Chat Agent (升级)                │ │                │
│  │  └ Web Search│  │                │    │  │                                           │ │                │
│  └──────────────┘  │                │    │  │  ├─ working memory (Schema-driven, Zod)   │ │                │
│                    │                │    │  │  │   用户画像 JSON: {name, location, prefs}│ │                │
│                    │                │    │  │  ├─ semantic recall (PgVector 向量检索)   │ │                │
│                    │                │    │  │  │   记忆前 N 轮对话 + 全站内容语义召回    │ │                │
│                    │                │    │  │  ├─ opcVectorQueryTool (createVectorQuery) │ │                │
│                    │                │    │  │  ├─ fetchUrlTool + fetchHtmlScrapeTool     │ │                │
│                    │                │    │  │  └─ submitForReviewTool                    │ │                │
│                    │                │    │  └───────────────────────────────────────────┘ │                │
│                    │                │    └─────────────────────────────────────────────────┘                │
│                    │                │                                                                       │
│                    │                │  ┌──── 编排层 ────┐  ┌──── 度量层 ────┐  ┌──── 存储层 ────┐          │
│                    │                │  │                 │  │                 │  │                 │          │
│                    │                │  │ 5 Workflows    │  │ 3 Evals        │  │ Supabase        │          │
│                    │                │  │ ├ discover     │  │ ├ discovery    │  │ ├ data_sources  │          │
│                    │                │  │ ├ enrich       │  │ │   quality     │  │ ├ ai_models     │          │
│                    │                │  │ ├ weekly-radar │  │ ├ chat          │  │ ├ extracted_…   │          │
│                    │                │  │ ├ health-check │  │ │   relevance   │  │ ├ review_queue  │          │
│                    │                │  │ └ user         │  │ └ (LLMRubric)  │  │ ├ communities   │          │
│                    │                │  │   onboarding   │  │                 │  │ ├ products      │          │
│                    │                │  │                │  │                 │  │ ├ news/events/… │          │
│                    │                │  │ Mastra         │  │ Mastra         │  │ ├ agent_memory  │ ★ NEW    │
│                    │                │  │ createWorkflow │  │ eval()         │  │ ├ extracted     │ ★ NEW    │
│                    │                │  │ .then().commit │  │                 │  │ │   _assets     │          │
│                    │                │  │                │  │                 │  │ └ opc_content   │ ★ NEW    │
│                    │                │  └────────────────┘  └────────────────┘  │ │   _embeddings  │          │
│                    │                │                                           │                 │          │
│                    │                │                                           │ PgVector +      │          │
│                    │                │  ┌──── 自愈层 ────┐                        │ PostgresStore   │          │
│                    │                │  │                 │                        │ (Mastra Memory) │          │
│                    │                │  │ health-check    │                        │                 │          │
│                    │                │  │ workflow 定期扫 │                        │ Embedding:      │          │
│                    │                │  │ → 10 failures   │                        │ text-embedding  │          │
│                    │                │  │   / 7 days      │                        │ -3-small        │          │
│                    │                │  │ → auto-disable  │                        │ (1536-dim)      │          │
│                    │                │  │ + retry 端点    │                        │                 │          │
│                    │                │  └────────────────┘                        └─────────────────┘          │
│                    │                │                                                                       │
│                    │                │  ┌──── 内容管线 (end-to-end) ────────────────────────────────────┐   │
│                    │                │  │                                                                │   │
│                    │                │  │  data_sources → fetch* → normalizeWithLLM → dedupe →           │   │
│                    │                │  │  extracted_items + review_queue → 人工审核 → publish →         │   │
│                    │                │  │  communities / products / news / tools / venues / events        │   │
│                    │                │  │                                                                │   │
│                    │                │  │  自学习回路:                                                    │   │
│                    │                │  │  0 items → rotate selectors → LLM learn → write back → retry    │   │
│                    │                │  │  agent_memory 记录每次 attempt 的命运 → 7天 10次失败 = 自禁     │   │
│                    │                │  └────────────────────────────────────────────────────────────────┘   │
│                    │                │                                                                       │
├────────────────────┴────────────────┴───────────────────────────────────────────────────────────────────────┤
│                                                                                                           │
│  依赖:  @mastra/core ^1.45.0  │  Next.js 16.2.9 (Turbopack)  │  Supabase (PostgREST + Auth + RLS)           │
│         @mastra/memory        │  @mastra/rag                │  @mastra/pg  │  pgvector  │  cheerio          │
│                                                                                                           │
│  所有 32 个任務已完成 ✅  │  迁移已推送 (LOCAL=REMOTE)  │  TypeScript 零错误                                 │
│                                                                                                           │
│  管理员: admin@opcgroup.com / Admin123456!                                                                 │
│  数据库: yyllpcnzpxzhbhrconvm.supabase.co                                                                  │
│  项目:   /Users/louloulin/Documents/opcgroup/opc-group                                                     │
│                                                                                                           │
└───────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```
