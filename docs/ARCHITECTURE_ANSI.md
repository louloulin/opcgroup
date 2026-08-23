# OPC Group · Agent 架构图 (ANSI 风格)

```
                       ┌──────────────────────────────────────────────────────────────────────┐
                       │                          OPC Group v3.0                               │
                       │                    三层 Agent + Mastra 全栈能力                        │
                       └────────────────────────────────┬─────────────────────────────────────┘
                                                        │
               ┌────────────────────────────────────────┴────────────────────────────────────────┐
               │                                                                                 │
    ┌──────────▼──────────┐              ┌───────────────▼──────────────┐        ┌──────────────▼───────────┐
    │  L1 Discovery Agent │              │    L2 Curator Agent (NEW)    │        │   L3 Chat Agent (升级)    │
    │       (升级)         │              │                             │        │                           │
    │                     │              │  ┌─────── scoreContent       │        │  ┌──── working memory ────│
    │  6 tools:           │──────────────▶  ├─────── dedupeContent      │───────▶│  ├──── semantic recall ───│
    │  ├ fetch_rss        │  候选内容     │  ├─────── classifyContent   │ 已策展 │  ├──── vectorQuery toolkit │
    │  ├ fetch_url        │              │  └─────── enrichContent      │        │  ├──── fetchUrl 工具      │
    │  ├ fetch_html_scrape│              │                             │        │  ├──── fetchHtmlScrape    │
    │  ├ extract_assets   │              │ 输出:                        │        │  └──── submitForReview   │
    │  ├ learn_selector ◀─│─ NEW ◎       │ • 质量分 0-10               │        │                           │
    │  └ submit_for_review│              │ • 分类 (news/community/…)   │        │  Schema-driven working    │
    │                     │              │ • 标签 (AI/SaaS/…​)          │        │  memory ── 用户画像 JSON   │
    │  自学习 ◎:           │              │ • 重排推荐                   │        │                           │
    │  • selector 轮换     │              └─────────────────────────────┘        └───────────────────────────┘
    │  • LLM 适配 ◎        │               ▲                │                   ▲            │
    │  • 24h 去抖          │               │                │                   │            │
    │  • 写回 `selectors_learned`          │                │                   │            │
    └──────────────────────┘               │                ▼                   │            ▼
                                            │  ┌────────────────────┐          │   ┌─────────────────────┐
                                            │  │   Mastra Memory   │          │   │   Mastra RAG (PgVector)│
                                            │  ├────────────────────┤          │   ├─────────────────────┤
                                            │  │ PostgresStore      │◀─────────┘   │ 6 tables embedded ── │
                                            │  │ PgVector Store     │              │ • communities        │
                                            │  │ Working Memory     │              │ • products           │
                                            │  │ ◀─ user_profile    │              │ • news               │
                                            │  └────────────────────┘              │ • tools              │
                                            ▼                                      │ • venues             │
                            ┌───────────────────────────┐                          │ • events             │
                            │   OpenAPI / MCP Server     │                          │                       │
                            │   ─────────────────────   │                          │ Embedding:           │
                            │   对外暴露 OPC 全站数据    │                          │ text-embedding-3-small│
                            │   ─ RSS / JSON / SSE      │                          └───────────────────────┘
                            │   可被外部 Agent 消费     │                                    ▲
                            └───────────────────────────┘                                    │
                                                                                            │
    ┌───────────────────┐   ┌─────────────────┐   ┌──────────────────┐   ┌──────────────┐ │
    │  5 Workflows      │   │   3 Evals       │   │   MCP 对外接口   │   │  Orchestrator │ │
    ├───────────────────┤   ├─────────────────┤   ├──────────────────┤   ├──────────────┤ │
    │ discover          │   │ discovery-quality│  │ /api/mcp         │   │ 原: 手写 if-else│─┤──▶ 各 Agent
    │ enrich            │   │ chat-relevance  │   │ GitHub / Web     │   │ 现: discover   │
    │ weekly-radar      │   └─────────────────┘   │ search MCP接入   │   │ workflow 替代  │
    │ health-check      │                        └──────────────────┘   └──────────────┘
    │ user-onboarding   │   ┌────────────────────────────────────────────┐
    └───────────────────┘   │           Agent 生命周期管理               │
                            │  ┌──────────────────────────────────┐     │
                            │  │ self-learning 选择器 ◎           │     │
                            │  │ agent_memory 命运记录            │     │
                            │  │ 10次失败/7天 → auto-disable       │     │
                            │  │ retry 端点 / enable 端点          │     │
                            │  └──────────────────────────────────┘     │
                            └────────────────────────────────────────────┘

    ┌──────────────────────────────────────────────────────────────────────────────────────┐
    │                               Admin 后台 (修复完成)                                   │
    │  /admin/agent   ←─── Agent 时间线 + 决策树 + selector 演化 (NEW)                      │
    │  /admin/review  ←─── 预览链接修复 (NEW)                                               │
    │  /admin/content ←─── 路由修复 (5 个 404 → 全都可用)                                  │
    │  /admin/models  ←─── 去重逻辑 (NEW)                                                   │
    │  /admin/sources ←─── type 补全 + 异常计数修正 (NEW)                                   │
    └──────────────────────────────────────────────────────────────────────────────────────┘
```
