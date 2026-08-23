# OPC Group · Architecture

> 完整的 AI Agent 自学习平台 + UI 活力改造架构图。
> 配套：ASCII 版本见 [ARCHITECTURE.txt](ARCHITECTURE.txt) · [ARCHITECTURE_ASCII.md](ARCHITECTURE_ASCII.md) · ANSI 着色版见 [ARCHITECTURE_ANSI.md](ARCHITECTURE_ANSI.md)。

## 目录

- [顶层架构](#顶层架构)
- [数据流](#数据流)
- [模块说明](#模块说明)
  - [Tier 1 · Discovery](#tier-1--discovery)
  - [Tier 2 · Curator](#tier-2--curator)
  - [Tier 3 · Admin & Publish](#tier-3--admin--publish)
  - [Tier 4 · Visitor](#tier-4--visitor)
- [数据库设计原则](#数据库设计原则)
- [AI 模型与记忆](#ai-模型与记忆)
- [部署拓扑](#部署拓扑)
- [扩展点](#扩展点)
- [相关文档](#相关文档)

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
│ TIER 3: Admin Console                                           │
│  ├─ /admin/agent       (run / retry / sources / memory)         │
│  ├─ /admin/content     (CRUD via content/[table]/[id])         │
│  ├─ /admin/review      (approve / reject + bulk)              │
│  ├─ /admin/models      (LLM CRUD + default + test)             │
│  ├─ /admin/audit       (audit_log)                            │
│  ├─ /admin/architecture                                            │
│  └─ /admin/users                                                 │
└──────────────┬───────────────────────────────────────────────┘
               │ publish
               ▼
┌──────────────────────────────────────────────────────────────┐
│ POSTGRES  ·  communities · products · news · radar_* · events │
│             tools · venues · registrations · chat_history · … │
│  RPCs: submit_registration · like_product · record_*_view ·   │
│        record_search                                            │
└──────────────┬───────────────────────────────────────────────┘
               │
               ▼
┌──────────────────────────────────────────────────────────────┐
│ TIER 4: Visitor Surfaces                                        │
│  ├─ /communities  /community/[id]   /local                     │
│  ├─ /plaza                                                      │
│  ├─ /news         /radar            /data                      │
│  ├─ /search       /signup /profile /settings /dashboard         │
│  └─ /chat         /agents /models  /marketplace                 │
└──────────────────────────────────────────────────────────────┘
```

## 数据流

### 写入流（content）

```
源站 ─► Discovery Agent ─► Curator Agent ─► review_queue ─► Admin ─► 主表
                                                                     │
                                                                     ▼
                                                              Visitor UI
```

### 读取流（visitor）

```
Browser ─► Next.js (SSR/SSG) ─► src/lib/supabase/data-service ─► Postgres
                              └─► src/lib/data.ts (回退)
```

### AI 流（chat）

```
Browser ─► /api/chat 或 /api/chat-v2 ─► Mastra runtime ─► Provider (DeepSeek/OpenAI/…)
                                                    └─► chat_history 表 (per-user memory)
```

## 模块说明

### Tier 1 · Discovery

负责从公开源抓取候选内容。Source 注册在 `data_sources` 表，由 `learned_selectors` 表记录自学习的 HTML 结构。

| Tool | 输入 | 输出 |
| --- | --- | --- |
| `opc_fetch_html_scrape` | URL + selector | 结构化字段 |
| `opc_fetch_rss` | RSS URL | 候选条目 |
| `opc_fetch_json_api` | JSON API endpoint | 候选条目 |
| `opc_fetch_csv` | CSV URL | 行 |
| `opc_fetch_flight` | flight payload URL | 航班式条目 |
| `opc_fetch_url` | 任意 URL | 原始 HTML / 状态码 |
| `opc_html_learn_selector` | 已成功抓取的 DOM | 复用的 selector |

### Tier 2 · Curator

负责把候选加工成可入库的条目。所有 tool 都是幂等的，便于重跑。

| Tool | 作用 |
| --- | --- |
| `opc_score_content` | 启发式 0-100 分（≥ 70 入审） |
| `opc_classify_content` | target_type（community/product/news/...）+ tags |
| `opc_dedupe_content` | URL hash + 7d 窗口 |
| `opc_vector_query` | pgvector 余弦相似（graceful degrade） |
| `opc_enrich_content` | LLM 重写摘要 |
| `opc_submit_review` | 唯一写入 `review_queue` 的入口 |

### Tier 3 · Admin & Publish

管理员触发 publish：

- 单条 approve → 从 `review_queue` 移到主表
- bulk approve → 批量发布
- reject → 标注失败原因
- 自动 publish（v0.5+）：高分候选直接入主表

### Tier 4 · Visitor

每个路由对应一条 data service + Safe* 回退：

| 路由 | data service |
| --- | --- |
| `/communities` | `getCommunities` |
| `/plaza` | `getProducts` |
| `/news` | `getNews` |
| `/radar` | `getRadarIssues` |
| `/data` | `getStats` |

## 数据库设计原则

1. **每张表都有 `created_at` + `updated_at`**，默认 `now()`
2. **文本主键**（slug）保留可读 URL，仅在性能必要时用 UUID
3. **写入路径 = SECURITY DEFINER RPC**，浏览器不直接 INSERT
4. **统计埋点 1h / 24h 幂等**（`view_log` / `search_history` / `product_likes`）
5. **JSONB 字段**用于扩展属性（如 `metadata`、`tags`），避免反复加列
6. **pgvector** 用于相似内容去重

完整 schema： [`supabase/migrations/`](../supabase/migrations/) · [`SUPABASE.md`](../SUPABASE.md)

## AI 模型与记忆

### Provider 解析

`src/lib/agent/providers/resolver.ts` 按以下优先级解析模型：

1. Admin 设为 default 的模型
2. 用户在 `/settings/llm-form` 选择的模型
3. 环境变量 `MASTRA_DEFAULT_MODEL`
4. 系统 fallback（deepseek-chat）

### 记忆

- 每用户一条 thread：`chat_history` 表 + Mastra memory（pgvector backend）
- `vector_query` 用 1536 维 OpenAI 兼容 embedding
- 记忆保留期：默认 30 天

### 工作流

| Workflow | 触发 | 阶段 |
| --- | --- | --- |
| `discover-workflow` | cron 6h | Discovery → Curator → submit_review |
| `enrich-workflow` | admin 手动 | LLM 重写 + 重打分 |
| `health-check-workflow` | cron daily | source 健康检查 + alert |
| `weekly-radar-workflow` | cron weekly | 雷达汇编 |
| `user-onboarding-workflow` | user signup | 引导邮件 + 默认设置 |

## 部署拓扑

```
                ┌────────────────────────┐
                │   Vercel (Edge/CDN)    │
                │   opc-group.vercel.app │
                └────────┬───────────────┘
                         │
        ┌────────────────┴────────────────┐
        │                                 │
        ▼                                 ▼
┌─────────────────┐               ┌─────────────────┐
│  Supabase Cloud │               │  Vercel Cron    │
│  Managed (PG)   │               │  /api/cron/sync │
└─────────────────┘               └─────────────────┘

Capacitor shells:
  android/  ─► APK/AAB  ─► Play Store
  ios/      ─► IPA      ─► App Store
  harmonyos/─► HAP      ─► AppGallery (v0.3)
```

详细步骤：[DEPLOYMENT.md](DEPLOYMENT.md)。

## 扩展点

如果你想加新功能，最容易接的几个口子：

| 想做什么 | 接哪里 |
| --- | --- |
| 加新的内容类型（events/tools/venues 之外） | `supabase/migrations/ + src/lib/supabase/data-service.ts + src/app/(main)/<feature>/` |
| 加新的 Discovery 源 | `data_sources` 表 + `src/mastra/tools/fetch-*` |
| 加新的 Curator tool | `src/mastra/tools/` + 注册到 `opc-curator-agent.ts` |
| 加新的 LLM provider | `src/lib/agent/providers/` + `llm.ts` |
| 加新的 API 路由 | `src/app/api/<feature>/route.ts` |
| 加新的管理页 | `src/app/admin/(authed)/<feature>/page.tsx` + sidebar nav |

## 相关文档

- 设计： [MASTRA_TOPLEVEL_DESIGN.md](../MASTRA_TOPLEVEL_DESIGN.md) · [OPC_GROUP_V4_GRAND_ARCHITECTURE.md](OPC_GROUP_V4_GRAND_ARCHITECTURE.md)
- 状态： [AGENT_MASTRA_CURRENT_STATE.md](AGENT_MASTRA_CURRENT_STATE.md)
- 审计： [docs/AUDIT-2026-06-23-data-pipeline.md](AUDIT-2026-06-23-data-pipeline.md)
- 验证： [docs/verify-2026-07-07/](verify-2026-07-07/)（多张验证截图）
- 远程 DB： [REMOTE_SUPABASE.md](REMOTE_SUPABASE.md)
