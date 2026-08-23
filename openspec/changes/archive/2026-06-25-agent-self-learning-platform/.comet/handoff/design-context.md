# Comet Design Handoff

- Change: agent-self-learning-platform
- Phase: design
- Mode: compact
- Context hash: 9ede763d54fd612500f1110eba43ce603d21fd9f0fd43c04b9cc14abaed935af

Generated-by: comet-handoff.sh

OpenSpec remains the canonical capability spec. This handoff is a deterministic, source-traceable context pack, not an agent-authored summary.

## openspec/changes/agent-self-learning-platform/proposal.md

- Source: openspec/changes/agent-self-learning-platform/proposal.md
- Lines: 1-47
- SHA256: bb20ccf9c6db981fb5a208164ebf3ad525cc1fa47a1cb841ad52796367f221dd

```md
## Why

OPC Group admin 后台存在 5 个路由 404、radar schema 漂移、数据源 kind 表单不完整、模型重复、排序混乱等影响日常运维的问题。同时 AI Agent 层只用了 Mastra 约 30% 的能力（仅 Agent + Tool），缺少 Memory、RAG、Workflow、Evals、MCP，导致 73% 的采集运行是 partial（大量去重/超时），且 Agent 无法自学习适应页面变化。本次变更一次性修复后台 bug 并将 Mastra 升级为具备自学习、多模态采集、语义检索、跨会话记忆的顶级 AI Agent 体系。

## What Changes

- 修复 5 个 admin 路由 404（radar_issues → radar，content/events/tools/venues → 正确路径）
- 修复 radar 页面 schema 漂移（select 列对齐 DB 实际字段）
- 数据源新建表单补全全部 6 种 kind（flight + html-scrape）
- 模型 resolver 增加 (provider, name) 去重逻辑，消除 6 个 DeepSeek-chat 重复
- 公开页面增加排序 toggle（最新/最早优先），修复异常计数逻辑
- 新增 pgvector 迁移 + `@mastra/memory` `@mastra/pg` `@mastra/rag` 依赖
- 新增三层 Agent 架构（L1 Discovery 升级 + L2 Curator + L3 Chat 升级）
- Discovery Agent 增加 selector 自学习 + 多模态抓取（og:image / links / embeds）
- Chat Agent 接入 Memory（working memory + semantic recall）+ RAG 向量检索
- 新增 5 个 Mastra Workflow（discover / enrich / weekly-radar / health-check / user-onboarding）
- 新增 LLMRubric Evals（抓取质量 + 聊天相关性）
- 新增 MCP server（暴露 OPC 数据）+ MCP client（接入 GitHub / web search）
- 新增 `/admin/agent` 页面（Agent 运行时间线 + 决策树 + selector 演化历史）

## Capabilities

### New Capabilities

- `admin-routing-fix`: 修复 5 个 admin 路由 404 和 radar schema 漂移
- `source-kind-completeness`: 数据源表单支持全部 6 种 kind
- `model-dedup`: 模型 resolver (provider, name) 去重
- `sort-toggle`: 公开页面排序 toggle + 异常计数修正
- `mastra-memory-rag`: pgvector + Memory + RAG 语义检索
- `agent-self-learning`: Discovery Agent selector 自学习 + 多模态采集
- `curator-agent`: L2 策展 Agent（质量评分 + 去重 + 分类 + 标签）
- `mastra-workflows`: 5 个 Mastra Workflow
- `mastra-evals`: LLMRubric 抓取质量 + 聊天相关性评估
- `mastra-mcp`: MCP server 暴露 OPC 数据 + MCP client 接入外部工具
- `admin-agent-page`: `/admin/agent` 页面（时间线 + 决策树 + selector 演化）

### Modified Capabilities

- `agent-auto-collection-coverage`: 扩展采集能力从纯文本到多模态（image / links / embeds）
- `agent-sync-dashboard`: 升级为 Workflow 驱动的可视化面板

## Impact

- **代码**: `src/mastra/` 新增 memory.ts / curator agent / 5 workflows / 3 evals / MCP / 6 tools；`src/app/admin/` 新增 agent 页 + 修复 routing / radar / sources / models；`src/lib/agent/orchestrator.ts` 增加 selector 自学习分支
- **数据库**: 新增 pgvector 扩展 + `agent_memory` / `extracted_assets` / `opc_content_embeddings` 表
- **依赖**: 新增 `@mastra/memory` `@mastra/libsql` `@mastra/pg` `@mastra/rag`
- **API**: 新增 `/api/admin/agent/memory` `/api/mcp` 端点
```

## openspec/changes/agent-self-learning-platform/design.md

- Source: openspec/changes/agent-self-learning-platform/design.md
- Lines: 1-74
- SHA256: 0ae6538495ac8b7ba3eb99144bcb722cd2ad8de3bd7b2b8e5f4fe96e259b8e66

```md
## Context

OPC Group 当前运行在 Next.js 16 + Supabase + Mastra `@mastra/core ^1.42.0`，但 Mastra 能力利用率仅 ~30%（2 个扁平 Agent + 4 个固定 Tool，无 Memory/RAG/Workflow/Evals/MCP）。Admin 后台有 5 个路由 404、radar schema 漂移等 bug。分析报告 `ADMIN_ANALYSIS_2026-06-24.md` 和 `MASTRA_TOPLEVEL_DESIGN.md` 已详述。

## Goals / Non-Goals

**Goals:**
- 修复 admin 后台 P0 路由 + radar + kind + 模型重复等 bugs
- Mastra 升级：Memory、RAG、Workflow、Evals、MCP
- 三层 Agent（L1 Discovery 自学习 + L2 Curator 策展 + L3 Chat 记忆化）
- 新增 `/admin/agent` 可视化页面

**Non-Goals:**
- 不改公开页面布局
- 不改 Supabase/ Vercel 部署架构
- 不下载二进制文件（图片只存 URL + SHA-256）

## Decisions

### 1. 三层 Agent 架构

```
L1 Discovery Agent (升级)       L2 Curator Agent (新)       L3 Chat Agent (升级)
├─ 6 tools + selector 自学习    ├─ score/dedupe/classify    ├─ Memory + RAG
├─ 多模态 (og:image/links)      └─ 输出结构化决策 JSON      └─ vectorQuery tool
└─ 写入 agent_memory                                       └─ working memory
```

**Why**: 当前 2 个 Agent 职责混合，发现 + 策展逻辑耦合在 orchestrator.ts 的 if-else 中。分层后每层独立测试、独立升级。

### 2. pgvector 作为向量存储（非 Pinecone/Weaviate）

**Why**: Supabase 原生支持 pgvector，零额外运维。`@mastra/pg` + `@mastra/rag` 直接复用现有 `DATABASE_URL`。

### 3. Workflow 替代手写 orchestrator

**Why**: Mastra Workflow 支持 suspend/resume（人审后恢复）、并行 step、内置可观测。当前 `orchestrator.ts` 是同步 for 循环，出异常时没有重试/暂停机制。

### 4. 图片仅存 metadata（URL + SHA-256）

**Why**: 存储二进制图片成本高。先存 metadata，后续 OCR/embed 作为独立 async job。

### 5. Selector 自学习策略

当 selector 返回 0 items → mini-LLM 调用猜新 selector → 失败 ≥3 次标记 source unhealthy → 持续 N 天自动 disable。

**Why**: 最小侵入，不破坏现有 fetch 工具接口。

### 6. 模型去重：upsert 而非 delete

resolver.ts 在 insert 前 `SELECT WHERE provider=? AND name=? LIMIT 1`，找到则 update。

**Why**: 保留历史 UUID 避免外键断裂。

## Risks / Trade-offs

- [pgvector 需要 Supabase 付费] → 先用本地 Docker Supabase 的 pgvector 开发，生产前确认
- [RSSHub 超时不是代码问题] → health-check-workflow 自动检测并 disable
- [73% partial 率短期不会清零] → 自学习 + health-check 逐步改善，目标 < 30%
- [设计文档很长] → 复用 MASTRA_TOPLEVEL_DESIGN.md 详细方案，本文件只做高层决策

## Migration Plan

1. Phase 1 (地基): pgvector 迁移 + 依赖安装 + Memory/RAG 接入 → 聊天先变"懂内容"
2. Phase 2 (自学习): Discovery 升级 + Curator Agent + 多模态工具
3. Phase 3 (Workflow): 5 个 workflow + Evals + `/admin/agent` 页
4. Phase 4 (MCP): MCP server + client 对外开放

每 Phase 可独立合并部署，不中断线上服务。

## Open Questions

- pgvector 生产计划费用？（本地 Docker 开发不需要）
- RSSHub 是否换用其他公共实例或自建？
```

## openspec/changes/agent-self-learning-platform/tasks.md

- Source: openspec/changes/agent-self-learning-platform/tasks.md
- Lines: 1-49
- SHA256: cc472affd913fbe769db2fe6489c4d6d2f201b828982c5c6e19219f1f0cf9bc6

```md
## 1. Admin 后台 Bug 修复（P0）

- [ ] 1.1 修复 content/page.tsx 中 `/admin/radar_issues` → `/admin/radar` 链接
- [ ] 1.2 修复 `[table]/[id]/edit-form.tsx` 中 3 个 router.push 错误（events/tools/venues）
- [ ] 1.3 修复 radar/page.tsx select 列对齐 DB schema（id,title,issue,date,summary,source,created_at）
- [ ] 1.4 数据源新建表单补全 flight + html-scrape 两个 SelectItem
- [ ] 1.5 模型 resolver 增加 (provider, name) upsert 去重逻辑
- [ ] 1.6 修复 sources/page.tsx failingCount 异常计数（排除从未运行的源）
- [ ] 1.7 公开页面增加排序 toggle（URL 参数 ?sort=asc|desc + localStorage）

## 2. 数据库地基（P1）

- [ ] 2.1 创建 pgvector 迁移（enable extension + agent_memory + extracted_assets + opc_content_embeddings）
- [ ] 2.2 安装依赖：pnpm add @mastra/memory @mastra/libsql @mastra/pg @mastra/rag
- [ ] 2.3 创建 src/mastra/memory.ts（Memory + PostgresStore + PgVector 单例）
- [ ] 2.4 创建 scripts/embed-content.ts（全量 embed 入向量库）
- [ ] 2.5 更新 src/mastra/index.ts 注册 storage

## 3. 三层 Agent 架构（P2）

- [ ] 3.1 升级 opc-discovery-agent：注入 memory + 多模态工具
- [ ] 3.2 新增 opc-curator-agent.ts（score/dedupe/classify 策展 Agent）
- [ ] 3.3 升级 opc-chat-agent：注入 memory + opcVectorQueryTool
- [ ] 3.4 新增 fetch-html-scrape selector 自学习逻辑
- [ ] 3.5 升级 fetch-url.ts 多模态（og:image/gallery/links/embeds）
- [ ] 3.6 新增 enrich-content.ts 工具（并行增强）
- [ ] 3.7 新增 vector-query.ts（createVectorQueryTool）
- [ ] 3.8 新增 score-content.ts / dedupe-content.ts / classify-content.ts

## 4. Workflow + Evals（P3）

- [ ] 4.1 新增 discover-workflow.ts（discover→curate→人审→publish）
- [ ] 4.2 新增 enrich-workflow.ts / weekly-radar-workflow.ts / health-check-workflow.ts / user-onboarding-workflow.ts
- [ ] 4.3 新增 discovery-quality.ts eval（LLMRubric 抓取质量）
- [ ] 4.4 新增 chat-relevance.ts eval（LLMRubric 聊天相关性）
- [ ] 4.5 更新 orchestrator.ts 调用 workflow 替代手写 if-else

## 5. MCP 对外开放（P4）

- [ ] 5.1 新增 src/mastra/mcp-server.ts（暴露 OPC 数据）
- [ ] 5.2 新增 src/mastra/mcp-clients.ts（接入 GitHub / web search）
- [ ] 5.3 新增 /api/mcp/route.ts SSE 入口

## 6. Admin 可视化页面

- [ ] 6.1 新增 /admin/agent 页面（左侧 source 列表 + 中间详情 + 右侧时间线）
- [ ] 6.2 新增 /api/admin/agent/memory 端点
- [ ] 6.3 新增 /api/admin/agent/retry + /api/admin/agent/enable 端点
- [ ] 6.4 在 /admin/agents 页面加 Workflows / Threads / Scores 三个 tab
```

## openspec/changes/agent-self-learning-platform/specs/admin-agent-page/spec.md

- Source: openspec/changes/agent-self-learning-platform/specs/admin-agent-page/spec.md
- Lines: 1-24
- SHA256: d0e67a3bf87431048d5b7eb60d8910a1ae2ab98f43e72ef824c47c9489c44ca5

```md
# admin-agent-page Specification

## Purpose
Today admin has no visibility into what the agent is doing or deciding. We need a single `/admin/agent` page that shows, for every source, a timeline of attempts + LLM calls + decisions — and lets admin approve suspended runs.

## ADDED Requirements

### Requirement: /admin/agent renders three-pane layout

`/admin/agent` MUST render a three-pane layout: left = source list with health badges, center = current source detail (recent attempts, selector history, last 3 raw items), right = timeline of last 30 attempts across all sources. Top = overview cards (total runs, success rate, self-corrected count, auto-disabled count).

#### Scenario: Page renders without errors
- **WHEN** admin opens `/admin/agent`
- **THEN** all four panes MUST render data fetched from `/api/admin/agent/memory`
- **AND** the page MUST NOT throw on empty data (empty states instead of errors)

### Requirement: Endpoints back the page

Three endpoints MUST back the page: `GET /api/admin/agent/memory?source_id=X` (timeline), `POST /api/admin/agent/retry` (manual retry with optional new selector), `POST /api/admin/agent/enable` (re-enable a disabled source).

#### Scenario: Manual retry triggers a new run
- **WHEN** admin clicks "重跑" on a failed source and confirms
- **THEN** `POST /api/admin/agent/retry` MUST invoke the orchestrator for that source
- **AND** a new `agent_memory` row MUST appear within 10s
```

## openspec/changes/agent-self-learning-platform/specs/admin-routing-fix/spec.md

- Source: openspec/changes/agent-self-learning-platform/specs/admin-routing-fix/spec.md
- Lines: 1-52
- SHA256: 597ec63a55a0492a072169a775f25117d6f7a33c18425fff33f7795d45675c3a

```md
# admin-routing-fix Specification

## Purpose
Eliminate the 5 production 404s and the radar schema-drift error that block admin operators from saving edits to events/tools/venues content and from opening the radar issues list. Fix the root cause (link + router.push paths and column mismatch) instead of adding redirects.

## ADDED Requirements

### Requirement: Radar issues link routes to real radar page

The "雷达" link rendered by `/admin/content/page.tsx` MUST navigate to a route that returns HTTP 200 (the real `/admin/radar` page), not `/admin/radar_issues` which 404s.

#### Scenario: Admin clicks Radar link from content admin
- **WHEN** an admin clicks the "雷达" link on `/admin/content`
- **THEN** the browser navigates to `/admin/radar`
- **AND** `/admin/radar` returns HTTP 200
- **AND** the rendered page contains the radar issues table (or a documented empty state, not a Next.js error boundary)

### Requirement: Content edit save redirects to correct admin subpath

After saving an `events`, `tools`, or `venues` edit form, the admin user MUST be redirected to the matching `/admin/{table}` listing page, not to `/admin/content/{table}` which 404s.

#### Scenario: Save edited event
- **WHEN** admin opens `/admin/content/events/{id}/edit`, modifies the row, and clicks "保存"
- **THEN** the browser navigates to `/admin/events`
- **AND** `/admin/events` returns HTTP 200
- **AND** the saved row is reflected in the events list (or a toast confirms success)

#### Scenario: Save edited tool
- **WHEN** admin saves `/admin/content/tools/{id}/edit`
- **THEN** browser navigates to `/admin/tools` (HTTP 200) and the new values appear in the list

#### Scenario: Save edited venue
- **WHEN** admin saves `/admin/content/venues/{id}/edit`
- **THEN** browser navigates to `/admin/venues` (HTTP 200) and the new values appear in the list

### Requirement: Radar page select columns match real DB schema

`/admin/radar` MUST query only columns that exist in `radar_issues`. Selecting any non-existent column currently raises PostgREST `PGRST204` and triggers a Next.js global error boundary.

#### Scenario: Radar page loads without schema error
- **WHEN** admin opens `/admin/radar`
- **THEN** the page MUST NOT throw `PGRST204`
- **AND** MUST render either the radar issues list or an explicit "no issues" empty state
- **AND** the underlying select statement MUST only request columns that exist on `radar_issues` (`id, title, issue, date, summary, source, created_at`)

### Requirement: Sidebar has no dead /admin/dashboard link

If `/admin/dashboard` is not a real route, the sidebar MUST NOT link to it. Real navigation continues to use `/admin`.

#### Scenario: Sidebar has no dead link
- **WHEN** admin loads `/admin` and inspects the sidebar
- **THEN** every nav link MUST resolve to HTTP 200 or to a route that renders a documented empty state without error
```

## openspec/changes/agent-self-learning-platform/specs/agent-self-learning/spec.md

- Source: openspec/changes/agent-self-learning-platform/specs/agent-self-learning/spec.md
- Lines: 1-41
- SHA256: 4fb0d6a6e90a284dbfd35cd59783159ad25af302141a96acc012e52dc3a7e497

```md
# agent-self-learning Specification

## Purpose
Discovery Agent currently uses fixed selectors / URLs. When a page changes, every cron run returns 0 items and the source silently becomes "partial" forever. We want adaptive selectors that retry with mutated candidates, and multi-modal capture (og:image / related links / embeds) so that downstream Curator and Chat Agent have richer material.

## ADDED Requirements

### Requirement: Selector retry on zero-result runs

When a `flight` or `html-scrape` run returns 0 items, the orchestrator MUST mutate the selector to the next candidate from a `selector_candidates` list and retry up to 3 times. Each attempt MUST be persisted to `agent_memory`.

#### Scenario: First attempt zero → retry with mutated selector
- **WHEN** a `flight` source returns 0 items on attempt 1
- **THEN** attempt 2 MUST use the next selector candidate
- **AND** an `agent_memory` row MUST exist for both attempts with `result_kind` and `selector` populated

#### Scenario: Three failed attempts mark source unhealthy
- **WHEN** attempt 1, 2, 3 all return 0 items
- **THEN** the source MUST be flagged `unhealthy` (e.g. via a `health_state` column or annotation in `last_error`)
- **AND** `data_sources.last_error` MUST explain that the selector is being re-learned

### Requirement: Auto-disable after sustained failures

A source whose `agent_memory` rows for the last 7 days show ≥10 `timeout` or `empty` results MUST be automatically `enabled=false` with `last_error='auto-disabled: N failures in 7 days'`.

#### Scenario: Sustained timeout source disabled
- **WHEN** RSSHub has timed out for source X on 10 of the last 14 cron runs
- **THEN** the next cron run MUST skip source X (because `enabled=false`)
- **AND** admin MUST see the auto-disable reason in `/admin/sources`

### Requirement: Multi-modal fetch captures og:image + links + embeds

`fetch-url` and `fetch-html-scrape` MUST extract at minimum: `og:image`, a curated `links` array (related / author / source), and any `enclosure` / embed assets. Results MUST be persisted as `extracted_assets` rows with `asset_type ∈ {image, link, embed, file}`.

#### Scenario: Article page extracts og:image
- **WHEN** `fetch-url` runs against an article page with `<meta property="og:image" content="…">`
- **THEN** an `extracted_assets` row MUST exist with `asset_type="image"`, `url=<og:image>`, and a SHA-256 of the URL (no binary download)

#### Scenario: HTML scrape extracts related links
- **WHEN** `fetch-html-scrape` extracts items from a page
- **THEN** any `<a>` matching a "related" / "author" / "source" heuristic MUST be persisted as `asset_type="link"` rows linked to the parent item
```

## openspec/changes/agent-self-learning-platform/specs/curator-agent/spec.md

- Source: openspec/changes/agent-self-learning-platform/specs/curator-agent/spec.md
- Lines: 1-35
- SHA256: 4e8a400a750c750f3692f032f853952ef46f104e45a680095ffc84af2a0f35fc

```md
# curator-agent Specification

## Purpose
Insert a dedicated L2 Curator Agent between Discovery (which produces raw items) and human review. The Curator scores quality, deduplicates semantically, classifies (news/event/tool/venue/community), and tags — so human reviewers see a much shorter, higher-quality queue.

## ADDED Requirements

### Requirement: Curator Agent runs after every Discovery run

Every successful Discovery run MUST invoke `opcCuratorAgent` over the newly persisted `extracted_items` and write its decisions back to the same row.

#### Scenario: Curator annotates quality score
- **WHEN** Discovery persists N raw items from source S
- **THEN** `opcCuratorAgent` MUST run over those items
- **AND** every item MUST end up with a `quality_score` (0-1) and `curator_decision ∈ {keep, dedupe, drop}`

#### Scenario: Semantic duplicate is collapsed
- **WHEN** two items have cosine similarity ≥0.92 over their title+summary embeddings
- **THEN** exactly one MUST be kept as `keep` and the other MUST be marked `dedupe` with a pointer to the kept item id

### Requirement: Curator classifies content into OPC buckets

Each item MUST receive one `bucket ∈ {news, event, tool, venue, community, radar}` based on the source config + Curator LLM call.

#### Scenario: New news source persists items with bucket=news
- **WHEN** a source with `bucket="news"` runs and persists 5 items
- **THEN** every persisted item MUST have `bucket="news"` after Curator runs

### Requirement: Curator is auditable

Every Curator decision MUST be persisted as an `agent_memory` row so admin can inspect why an item was dropped or deduped.

#### Scenario: Drop decision is auditable
- **WHEN** Curator drops an item
- **THEN** an `agent_memory` row MUST exist with `result_kind="dropped"` and `error_message` describing the reason
```

## openspec/changes/agent-self-learning-platform/specs/mastra-evals/spec.md

- Source: openspec/changes/agent-self-learning-platform/specs/mastra-evals/spec.md
- Lines: 1-24
- SHA256: 529cee8c6b0b8aea2aec1adc85c96da44d122fb500f48487e56d687a348195ab

```md
# mastra-evals Specification

## Purpose
Wire up `LLMRubric`-based evals so we can quantify the quality of Discovery runs and Chat responses over time. Without evals we have no way to know if a model upgrade or prompt tweak actually improved things.

## ADDED Requirements

### Requirement: Discovery-quality eval rubric

`src/mastra/evals/discovery-quality.ts` MUST export a `discoveryQuality` metric that scores a sample of persisted items against an LLMRubric (relevance, freshness, completeness).

#### Scenario: Eval reports scores per source
- **WHEN** the eval is run over the last 24h of items grouped by source
- **THEN** the output MUST include a mean score (0-1) per source
- **AND** sources with mean <0.4 MUST be flagged for review

### Requirement: Chat-relevance eval rubric

`src/mastra/evals/chat-relevance.ts` MUST export a `chatRelevance` metric that scores sampled chat transcripts against an LLMRubric (groundedness, relevance, helpfulness).

#### Scenario: Chat eval reports regression
- **WHEN** the eval is run against the last 50 chat transcripts
- **THEN** a mean score MUST be produced
- **AND** a drop >0.1 from the prior week MUST emit a warning in `/admin/agent`
```

## openspec/changes/agent-self-learning-platform/specs/mastra-mcp/spec.md

- Source: openspec/changes/agent-self-learning-platform/specs/mastra-mcp/spec.md
- Lines: 1-24
- SHA256: 2ee0efad53be7b2f4d5e8b3748085b8ee24a839ad7da91b2a998259619e142c8

```md
# mastra-mcp Specification

## Purpose
Expose OPC's data (sources, items, agent runs) as MCP so external agents (Claude Desktop, Cursor, etc.) can read it. Also pull in external tools (GitHub, web search) via MCP clients so OPC agents don't have to maintain those integrations natively.

## ADDED Requirements

### Requirement: MCP server exposes OPC data

`src/mastra/mcp-server.ts` MUST register a Mastra MCP server with tools for: `list_sources`, `list_recent_items`, `get_agent_run`, `search_items`. The server MUST be reachable over SSE via `/api/mcp`.

#### Scenario: External MCP client lists sources
- **WHEN** an MCP client (e.g. Claude Desktop) connects to `/api/mcp` and calls `list_sources`
- **THEN** it MUST receive the same JSON shape `/admin/sources` uses
- **AND** credentials MUST be required (admin bearer token)

### Requirement: MCP clients registered on the Mastra instance

`src/mastra/mcp-clients.ts` MUST register MCP clients for `github` and `web_search` so agents can use them as tools without bespoke integrations.

#### Scenario: Discovery Agent uses GitHub MCP
- **WHEN** Discovery is asked to "summarize the last 5 issues in mastra-ai/mastra"
- **THEN** the agent MUST be able to call `mcp.github.list_issues` via the registered MCP client
- **AND** the result MUST be returned to the agent in <5s
```

## openspec/changes/agent-self-learning-platform/specs/mastra-memory-rag/spec.md

- Source: openspec/changes/agent-self-learning-platform/specs/mastra-memory-rag/spec.md
- Lines: 1-46
- SHA256: 5574993a215d750e395aa83c03abeca132e495b3838fb73ba620c33ca941c3bc

```md
# mastra-memory-rag Specification

## Purpose
Stand up the Memory + RAG substrate that the upgraded agents will consume: a single Postgres-backed vector store (pgvector), reusable Memory factory, and a vector query tool. Without this, Chat Agent cannot recall past sessions and Discovery cannot share knowledge across sources.

## ADDED Requirements

### Requirement: pgvector extension and three new tables

A migration MUST enable the `vector` extension and create three tables: `agent_memory`, `extracted_assets`, `opc_content_embeddings`. Indexes MUST cover the common query paths (`source_id, learned_at DESC` and a vector index for cosine distance).

#### Scenario: Migration applies cleanly on local Supabase
- **WHEN** the migration is applied via `supabase db reset` against a local pgvector-enabled Postgres
- **THEN** `agent_memory`, `extracted_assets`, and `opc_content_embeddings` MUST exist
- **AND** the `vector` extension MUST show in `\\dx`

### Requirement: Memory singleton uses PostgresStore + PgVector

`src/mastra/memory.ts` MUST export a singleton `Memory` instance configured with `PostgresStore` (working memory + threads) and `PgVector` (semantic recall). It MUST be importable by every agent in `src/mastra/agents/`.

#### Scenario: Imported Memory used by Chat Agent
- **WHEN** `opcChatAgent` is constructed with `memory: mastraMemory`
- **THEN** a user thread created via `memory.createThread()` MUST persist to Postgres
- **AND** subsequent messages MUST recall past messages for the same thread

### Requirement: opcVectorQueryTool exposes similarity search

`src/mastra/tools/vector-query.ts` MUST expose `opcVectorQueryTool` (built on `createVectorQueryTool`) over the `opc_content_embeddings` table. Agents MUST be able to call it with a natural-language query and receive top-K matches with their text + source URL.

#### Scenario: Agent queries the vector store
- **WHEN** an agent calls `opcVectorQueryTool` with `query="open source LLM ranking"` and `topK=5`
- **THEN** the response MUST be ≤5 items
- **AND** each item MUST include `text`, `source_url`, and `score`
- **AND** results MUST be ranked by descending score

### Requirement: Embed-content script bulk-loads existing items

`scripts/embed-content.ts` MUST iterate every `extracted_items` row, embed it via the active embedding model, and upsert into `opc_content_embeddings`. It MUST be idempotent: re-running MUST NOT create duplicate rows.

#### Scenario: First run embeds all items
- **WHEN** the script is executed on a fresh DB
- **THEN** every row in `extracted_items` MUST have a corresponding row in `opc_content_embeddings`

#### Scenario: Second run is idempotent
- **WHEN** the script is executed a second time without new items
- **THEN** the row count in `opc_content_embeddings` MUST NOT increase
```

## openspec/changes/agent-self-learning-platform/specs/mastra-workflows/spec.md

- Source: openspec/changes/agent-self-learning-platform/specs/mastra-workflows/spec.md
- Lines: 1-32
- SHA256: 2d972a38c0586c1e6dbe38441d5ac01dd66a2aea375e3115d9ad683bb9fc0d1d

```md
# mastra-workflows Specification

## Purpose
Replace the synchronous `orchestrator.ts` for-loop with proper Mastra Workflows. Workflows give us suspend/resume (human review), parallel steps, and observability — and they let the `/admin/agent` page render a real timeline of where each run is paused.

## ADDED Requirements

### Requirement: Five named workflows

The codebase MUST ship five workflows: `discover-workflow`, `enrich-workflow`, `weekly-radar-workflow`, `health-check-workflow`, `user-onboarding-workflow`. Each MUST be registered on the Mastra instance.

#### Scenario: All workflows visible to Mastra
- **WHEN** `mastra.workflows` is inspected at runtime
- **THEN** all five workflows MUST be present with non-empty step lists

### Requirement: Discover workflow suspends for human review

`discover-workflow` MUST suspend after Curator scoring. Resume MUST be triggered by an admin action (`POST /api/admin/agent/approve`) and MUST mark items `status="published"`.

#### Scenario: Admin approves a batch
- **WHEN** discover-workflow completes Curator and suspends
- **THEN** a `mastra.workflows.discover.run.runs.<id>` suspended state MUST be visible to `/admin/agent`
- **AND** on `POST /api/admin/agent/approve` with that run id, the workflow MUST resume and the items MUST end up with `status="published"`

### Requirement: Health-check workflow runs daily

A cron MUST invoke `health-check-workflow` once per day. It MUST scan `agent_memory` for the last 7 days, mark persistently failing sources `enabled=false`, and write an audit row per affected source.

#### Scenario: Daily health check disables persistent failures
- **WHEN** the cron at `0 3 * * *` runs the health-check workflow
- **THEN** any source with ≥10 failures in the last 7 days MUST be set to `enabled=false` with the documented `last_error` string
- **AND** an `agent_memory` row MUST exist for each auto-disable with `result_kind="auto_disabled"`
```

## openspec/changes/agent-self-learning-platform/specs/model-dedup/spec.md

- Source: openspec/changes/agent-self-learning-platform/specs/model-dedup/spec.md
- Lines: 1-36
- SHA256: c0522ad9376565f966827f00a3e1316e341391a9cc1fd7defe2aeef411754c0c

```md
# model-dedup Specification

## Purpose
The model resolver (`src/lib/agent/providers/resolver.ts`) writes a new row every time env changes, leaving 6 rows of `DeepSeek · deepseek-chat` with different UUIDs. `getActiveAiModel()` picks one but the others pollute the admin UI and risk being selected inconsistently.

## ADDED Requirements

### Requirement: Resolver upserts by (provider, name)

`src/lib/agent/providers/resolver.ts` MUST guarantee at most one row per `(provider, name)` pair with `enabled=true`. A second insert with the same pair MUST update the existing row in place (preserve UUID and `enabled` state) rather than insert.

#### Scenario: Second deepseek-chat row is upserted
- **WHEN** the resolver is called twice with `provider="deepseek"` and `name="deepseek-chat"`
- **THEN** exactly one row MUST exist with that pair after both calls
- **AND** the original UUID MUST be preserved

#### Scenario: Disabling then re-inserting re-enables existing row
- **WHEN** an admin disables an existing model row and the resolver inserts the same `(provider, name)` again
- **THEN** the existing row MUST be updated (not re-inserted) and MUST reflect the new env-derived fields

### Requirement: Admin /admin/models surfaces dedup state

`/admin/models` MUST visually group or label duplicates of the same `(provider, name)` so admin can spot accidental clones.

#### Scenario: Models page shows dedup hint
- **WHEN** admin opens `/admin/models`
- **THEN** duplicate `(provider, name)` rows MUST be marked (badge or grouped) so admin can act
- **AND** the active model badge MUST point at the single canonical row

### Requirement: getActiveAiModel is deterministic

After dedup, calling `getActiveAiModel()` repeatedly MUST always return the same row. No "race" between duplicate rows.

#### Scenario: Repeated RPC calls return same row
- **WHEN** `getActiveAiModel()` is invoked N times in succession
- **THEN** the returned row UUID MUST be identical every time
```

## openspec/changes/agent-self-learning-platform/specs/sort-toggle/spec.md

- Source: openspec/changes/agent-self-learning-platform/specs/sort-toggle/spec.md
- Lines: 1-29
- SHA256: 759b4942d4337f9b19cddac2caecfce6b8a74feccd551f795740f3ce910b2ba4

```md
# sort-toggle Specification

## Purpose
Public pages all sort DESC by default. Some pages (`/events`, `/radar`) appear out-of-order due to data quality issues, while admin operators expect to flip between "newest first" and "earliest first" depending on the workflow. Also: `/admin/sources` failingCount currently counts never-run enabled sources as failing.

## ADDED Requirements

### Requirement: Public page sort toggle persists per user

Each public list page (`/news`, `/communities`, `/events`, `/plaza`, `/products`, `/tools`, `/venues`, `/radar`) MUST show a small toggle in the top-right of the list. Default is DESC ("最新优先"). User choice MUST persist via `?sort=asc|desc` URL param AND localStorage.

#### Scenario: User flips events to earliest first
- **WHEN** admin opens `/events` and clicks the sort toggle
- **THEN** the URL updates to `?sort=asc`
- **AND** the list re-renders with earliest first
- **AND** the choice persists after a full page reload

#### Scenario: Reload preserves user's sort choice
- **WHEN** admin reloads any page after picking a sort
- **THEN** the page MUST honor the persisted choice (localStorage) before URL param defaults

### Requirement: Sources page failingCount excludes never-run sources

`/admin/sources` `failingCount` MUST count only sources whose latest run ended in `failed` or `partial`. Enabled sources with `last_run_status = null` MUST NOT be counted as failing.

#### Scenario: New enabled source shows in enabled list, not failing list
- **WHEN** admin creates a new enabled source and the page re-renders before any run has happened
- **THEN** the failing counter MUST NOT include that source
- **AND** the source row MUST clearly indicate "尚未运行"
```

## openspec/changes/agent-self-learning-platform/specs/source-kind-completeness/spec.md

- Source: openspec/changes/agent-self-learning-platform/specs/source-kind-completeness/spec.md
- Lines: 1-28
- SHA256: 24a77ca9708ad8a42f90571fe2bc94d079265a269ed270377bd338c05909ef95

```md
# source-kind-completeness Specification

## Purpose
The data-source creation form only exposes 4 of the 6 kinds the orchestrator supports (`rss`, `json-api`, `csv`, `url-quote`). `flight` and `html-scrape` are accepted by the runner but unreachable from the UI, blocking admin from creating the most-needed sources (14 of 24 existing rows are `flight`).

## ADDED Requirements

### Requirement: New source form supports all 6 kinds

The "新建数据源" form MUST expose every kind that `src/lib/agent/orchestrator.ts` accepts: `rss`, `json-api`, `csv`, `url-quote`, `flight`, `html-scrape`. No kind MAY be hidden behind a hard-coded type narrowing.

#### Scenario: Form shows six kind options
- **WHEN** admin opens `/admin/sources/new`
- **THEN** the kind `Select` MUST render 6 options with the labels used by the listing page (`kindLabel`)
- **AND** selecting `flight` or `html-scrape` MUST save the row with the exact kind string the orchestrator expects

#### Scenario: Saved flight source runs without kind error
- **WHEN** admin saves a new source with kind=`flight` and triggers a run
- **THEN** the orchestrator MUST dispatch the flight collector
- **AND** `data_sources.last_run_status` MUST transition to `ok`, `partial`, or `failed` (never `unknown_kind`)

### Requirement: Sources list labels every kind uniformly

The listing page MUST already label all 6 kinds (`kindLabel`) — this requirement locks that behavior so adding new kinds to the form does not regress the listing.

#### Scenario: Listing shows correct label for flight source
- **WHEN** admin opens `/admin/sources` and the DB has a `flight` source
- **THEN** the row MUST show the same Chinese label used by the form (`Flight 抓取`)
```

