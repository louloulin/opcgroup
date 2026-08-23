# OPC Group Architecture

> 完整的 AI Agent 自学习平台 + UI 活力改造 架构图。  
> OpenSpec change: `ui-vitality-refresh` · Comet workflow: `full`

## 顶层架构

```
                          OPC GROUP · AGENT + UI VITALITY

  Public Sources                    Visitor Browser
  ┌──────────────────────┐          ┌────────────────────────────────┐
  │ RSS                  │          │ Brand gradient hero            │
  │ HTML list            │          │ Page transition (template.tsx) │
  │ JSON API             │          │ framer-motion micro-interacts  │
  │ CSV / Flight payload │          │ recharts data viz              │
  └──────────┬───────────┘          └───────────────┬────────────────┘
             │                                       ▲
             ▼                                       │ published
┌──────────────────────────────────────────────────────────────┐
│ TIER 1: Mastra Discovery Agent                                  │
│  ├─ opc_html_learn_selector  (self-learning)                   │
│  ├─ opc_fetch_html_scrape                                       │
│  ├─ opc_fetch_rss                                               │
│  ├─ opc_fetch_url                                               │
│  └─ opc_fetch_json_api / opc_fetch_csv / opc_fetch_flight        │
└──────────────┬───────────────────────────────────────────────┘
               │ normalized candidates
               ▼
┌──────────────────────────────────────────────────────────────┐
│ TIER 2: Mastra Curator Agent                                    │
│  ├─ opc_score_content       (heuristic 0-100)                  │
│  ├─ opc_classify_content    (target_type + tags)               │
│  ├─ opc_dedupe_content      (URL hash + recent window)         │
│  ├─ opc_vector_query        (pgvector semantic; graceful ↓)     │
│  ├─ opc_enrich_content      (LLM re-summary)                   │
│  └─ opc_submit_review       (→ review_queue)                   │
└──────────────┬───────────────────────────────────────────────┘
               │ quality-gated pending review
               ▼
┌──────────────────────────────────────────────────────────────┐
│ SUPABASE · data + audit + memory                                │
│  data_sources | extracted_items | review_queue                 │
│  agent_runs    | agent_memory    | ai_models  | audit_log       │
│  (vector: opc_content_embeddings, best-effort, degrades)        │
└──────────────┬───────────────────────────────────────────────┘
               │ approved only
               ▼
┌──────────────────────────────────────────────────────────────┐
│ TIER 3: Admin Human Review (Next.js 16)                          │
│  /admin/review  · /admin/agent  · /admin/sources                │
│  /admin/runs    · /admin/models · /admin/audit                  │
│                                                                  │
│  UI vitality: framer-motion + brand colors + recharts            │
└──────────────┬───────────────────────────────────────────────┘
               │ publish RPC
               ▼
┌──────────────────────────────────────────────────────────────┐
│ PUBLIC CONTENT                                                  │
│  news | radar | products | communities | tools | events | venues│
│  ── page transitions, card hover, data viz, brand identity ──   │
└──────────────────────────────────────────────────────────────┘
```

## 三层 Agent 栈（详细）

```
  ┌─────────────────────────────────────────────────────────────┐
  │ Tier 1 — opc-discovery-agent                                  │
  │   职责: 拉取原始数据                                           │
  │   失败模式: 空 scrape, 站点改版, 反爬                          │
  │   自愈: opc_html_learn_selector (persist 24h)                 │
  │   工具: 8 个 fetch_* + learn_selector                          │
  └─────────────────────────────────────────────────────────────┘
                              │
                              │ normalized candidate items
                              ▼
  ┌─────────────────────────────────────────────────────────────┐
  │ Tier 2 — opc-curator-agent                                    │
  │   职责: 评分 / 去重 / 分类 / 增强                               │
  │   失败模式: 重复内容, 低质量, 缺少摘要                          │
  │   自愈: vector_query + dedupe_content                         │
  │   工具: score + classify + dedupe + enrich + vector + submit   │
  └─────────────────────────────────────────────────────────────┘
                              │
                              │ pending review (score ≥ 60)
                              ▼
  ┌─────────────────────────────────────────────────────────────┐
  │ Tier 3 — Admin Human Review                                   │
  │   职责: 人工审核 + 发布                                        │
  │   硬规则: AI 输出永不自动 publish                              │
  │   可观测: audit_log + agent_runs + agent_memory               │
  └─────────────────────────────────────────────────────────────┘
```

## UI 组件树（关键路径）

```
  app/layout.tsx
   └─ app/template.tsx              ← PageTransition (AnimatePresence)
       └─ children                  ← 每个 route 的根
           ├─ (main)/page.tsx
           │   └─ HeroSection       ← brand gradient + AnimatedCounter × 4
           │   └─ CityChart         ← recharts BarChart
           │   └─ StaggerContainer  ← motion variants
           │
           ├─ (main)/plaza/page.tsx
           │   └─ GrowthTrendChart  ← recharts LineChart
           │
           ├─ (main)/news/page.tsx
           │   └─ NewsTimelineChart ← recharts AreaChart
           │
           └─ admin/(authed)/layout.tsx
               └─ AdminSidebar      ← 折叠过渡
                   └─ AdminDashboard
                       ├─ StatCard × N  ← stagger + count-up
                       ├─ TimelineChart
                       ├─ SourceHealth  ← PulseStatus
                       └─ AgentTrigger  ← motion.button loading
```

## 关键不变量

1. **AI 永不自动发布** — `publish` 路径必须经过 admin review + audit_log
2. **运行时模型真相** — Agent 调用使用 `ai_models` 表，fallback 仅在 DB 缺失时
3. **选择器自学习持久化** — learned selectors 写入 `data_sources.config.selectors_learned`，可审查
4. **向量降级** — pgvector 不可用时用 URL hash + recent window
5. **页面过渡在 template.tsx** — layout.tsx 保持挂载，template.tsx 重挂载

## 性能边界

| 资源 | 预算 | 引入方式 |
|---|---|---|
| framer-motion | ~30KB gz | 客户端，非首屏 lazy |
| recharts | ~150KB gz | 仅图表页 dynamic import |
| @mastra/core | ~200KB | 服务端专用 |
| 新组件 (motion/) | <5KB | 客户端 |
| 品牌色 | 0KB | CSS 变量 |

## 升级路径

- AI 模型切换：编辑 `ai_models` 表 (无需 redeploy)
- 新增数据源类型：新增 `opc_fetch_<type>` 工具 → 注册到 discovery agent
- 新增策展规则：编辑 `opc-curator-agent` instructions → 写回 delta spec
- 新增 Admin 页面：`/admin/(authed)/<slug>/page.tsx` + API 路由
