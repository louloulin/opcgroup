---
comet_change: agent-self-learning-platform
role: technical-design
canonical_spec: openspec
archived-with: 2026-06-25-agent-self-learning-platform
status: final
---

# Agent Self-Learning Platform — Technical Design

## Context

OPC Group 当前运行在 Next.js 16 + Supabase + Mastra `@mastra/core ^1.42.0`：
- Admin 后台有 5 个真 404 + radar schema 漂移 + 模型重复 + 排序混乱等 P0 问题
- Mastra 能力利用率 ~30%：仅 2 个扁平 Agent + 4 个固定 Tool，无 Memory/RAG/Workflow/Evals/MCP
- 76 次 agent_run 中 73% 是 partial（大量 dedupe/超时）
- 详见 `opc-group/ADMIN_ANALYSIS_2026-06-24.md` 和 `MASTRA_TOPLEVEL_DESIGN.md`

本设计将一次性修复后台 bug 并把 Mastra 升级为带自学习、多模态采集、语义检索、跨会话记忆的顶级 AI Agent 体系。

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                       ADMIN UI (Next.js App Router)                 │
├─────────────────────────────────────────────────────────────────────┤
│  /admin (fix P0)  /admin/sources  /admin/models  /admin/agent NEW   │
│  /admin/events   /admin/tools   /admin/venues   /admin/runs        │
└────────────────────────────┬────────────────────────────────────────┘
                             │ tRPC / fetch
┌────────────────────────────┴────────────────────────────────────────┐
│                       API ROUTES                                    │
│  /api/admin/auth  /api/admin/agent/{memory,retry,enable}  /api/mcp │
└────────────────────────────┬────────────────────────────────────────┘
                             │
┌────────────────────────────┴────────────────────────────────────────┐
│                    MASTRA PLATFORM  (@mastra/core)                  │
├─────────────────────────────────────────────────────────────────────┤
│  L1 Discovery      L2 Curator       L3 Chat                         │
│  ┌──────────────┐ ┌──────────────┐ ┌──────────────┐                 │
│  │ selector self│ │ score/dedupe │ │ Memory+RAG   │                 │
│  │ + multimodal │ │ /classify    │ │ + vector qry │                 │
│  └──────┬───────┘ └──────┬───────┘ └──────┬───────┘                 │
│         │                │                │                         │
│  ┌──────┴────────────────┴────────────────┴─────────────┐           │
│  │ Tools: fetch-rss | fetch-url | fetch-html-scrape |  │           │
│  │        enrich | vector-query | score/dedupe/classify│           │
│  │        extract-links | extract-og-image              │           │
│  └──────────────────────┬──────────────────────────────┘           │
│                         │                                          │
│  ┌──────────────────────┴──────────────────────────────┐           │
│  │ Workflows: discover | enrich | weekly-radar |       │           │
│  │             health-check | user-onboarding          │           │
│  └──────────────────────┬──────────────────────────────┘           │
│                         │                                          │
│  ┌──────────────────────┴──────────────────────────────┐           │
│  │ Memory: PostgresStore + PgVector + Working Memory    │           │
│  │ Evals:  discovery-quality | chat-relevance           │           │
│  │ MCP:    server (OPC data) + clients (GitHub/search)  │           │
│  └──────────────────────┬──────────────────────────────┘           │
└─────────────────────────┼───────────────────────────────────────────┘
                          │
┌─────────────────────────┴───────────────────────────────────────────┐
│                   SUPABASE  (Postgres + pgvector)                  │
│  data_sources | extracted_items | agent_memory NEW |              │
│  extracted_assets NEW | opc_content_embeddings NEW                │
└────────────────────────────────────────────────────────────────────┘
```

## Three-Layer Agent Architecture

### L1 Discovery Agent (升级)
- **职责**：执行 cron 抓取任务
- **新能力**：
  - 注入 `memory: mastraMemory`
  - `enrichContentTool`（并行增强）
  - 失败时 selector 自学习（mutation 候选列表 + LLM 猜测）
  - 多模态：og:image / links / embeds 持久化到 `extracted_assets`
- **输入**：`data_sources` 中 `enabled=true` 的行
- **输出**：写入 `extracted_items` + `agent_memory` + `extracted_assets`

### L2 Curator Agent (新)
- **职责**：质量评分 + 语义去重 + 分类 + 标签
- **工具**：`scoreContentTool`, `dedupeContentTool`, `classifyContentTool`
- **输入**：Discovery 写入的 raw `extracted_items`
- **输出**：写回 `extracted_items.quality_score`, `bucket`, `curator_decision`，并写 `agent_memory`
- **审计**：每个 drop/dedupe 决策必须能在 agent_memory 追溯

### L3 Chat Agent (升级)
- **职责**：公开页面右侧 AI 聊天
- **新能力**：
  - `memory: mastraMemory`（working memory + semantic recall）
  - `opcVectorQueryTool`（RAG 检索 `opc_content_embeddings`）
  - 跨会话记忆：用户偏好、聊过的主题
- **输入**：用户消息 + 历史线程 + 向量召回
- **输出**：基于真实 OPC 内容的回答

## Workflows (替代 orchestrator 手写 for 循环)

| Workflow | Trigger | Steps | Suspend Point |
|----------|---------|-------|---------------|
| `discover-workflow` | cron 每 6h | fetch → parse → enrich → curate → human review → publish | Curator 后挂起等待 `/api/admin/agent/approve` |
| `enrich-workflow` | 用户在 `/admin/items/[id]` 点击"增强" | parallel: og-image, links, score, embed | 不挂起 |
| `weekly-radar-workflow` | cron `0 9 * * MON` | collect → dedupe → score → ai-summarize → publish radar | 不挂起 |
| `health-check-workflow` | cron `0 3 * * *` | scan agent_memory last 7d → auto-disable unhealthy | 不挂起 |
| `user-onboarding-workflow` | 新用户首次登录 | detect role → recommend sources → save preference to memory | 不挂起 |

## Data Model

```sql
-- migration: 20260625000001_agent_memory.sql
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE agent_memory (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  source_id TEXT NOT NULL REFERENCES data_sources(id) ON DELETE CASCADE,
  attempt INTEGER NOT NULL DEFAULT 1,
  selector TEXT,
  selector_history JSONB DEFAULT '[]',
  result_kind TEXT NOT NULL,
  items_fetched INTEGER DEFAULT 0,
  items_persisted INTEGER DEFAULT 0,
  llm_provider TEXT,
  llm_prompt_tokens INTEGER,
  llm_completion_tokens INTEGER,
  duration_ms INTEGER,
  error_message TEXT,
  learned_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_agent_memory_source ON agent_memory(source_id, learned_at DESC);
CREATE INDEX idx_agent_memory_health ON agent_memory(result_kind, learned_at DESC);

CREATE TABLE extracted_assets (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  item_id TEXT NOT NULL REFERENCES extracted_items(id) ON DELETE CASCADE,
  asset_type TEXT NOT NULL,           -- 'image' | 'link' | 'embed' | 'file' | 'audio' | 'video'
  url TEXT NOT NULL,
  text TEXT,                          -- link text / image alt
  mime TEXT,
  sha256 TEXT,                        -- URL SHA-256 for dedup
  width INTEGER,
  height INTEGER,
  extracted_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_extracted_assets_item ON extracted_assets(item_id);
CREATE INDEX idx_extracted_assets_sha ON extracted_assets(sha256);

CREATE TABLE opc_content_embeddings (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  item_id TEXT NOT NULL REFERENCES extracted_items(id) ON DELETE CASCADE,
  text TEXT NOT NULL,                 -- chunk
  embedding vector(1536),             -- text-embedding-3-small default
  source_url TEXT,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_opc_embeddings_vector ON opc_content_embeddings USING ivfflat (embedding vector_cosine_ops);
```

## Selector Self-Learning Loop

```text
on flight / html-scrape run returning 0 items:
  history = SELECT selector_history FROM agent_memory WHERE source_id=? ORDER BY attempt DESC LIMIT 5
  candidates = parseSelectorCandidates(source.config.selector_candidates) + history
  next_selector = candidates[(attempt - 1) % candidates.length]
  INSERT agent_memory(attempt=last+1, selector=next_selector, result_kind='retrying')
  RETRY with new selector

on 3 consecutive empty attempts:
  UPDATE data_sources SET last_error='unhealthy: selector unable to extract'
  INSERT agent_memory(result_kind='unhealthy', error_message='3+ empty attempts')

on RSSHub timeout:
  SELECT count(*) FROM agent_memory 
   WHERE source_id=? AND result_kind='timeout' AND learned_at > now() - interval '7 days'
  if >= 10:
    UPDATE data_sources SET enabled=false, last_error='auto-disabled: 10 timeouts in 7 days'
    INSERT agent_memory(result_kind='auto_disabled', error_message=...)
```

## MCP (双向)

- **Server**：暴露 `list_sources` / `list_recent_items` / `get_agent_run` / `search_items`，SSE 端点 `/api/mcp`
- **Clients**：注册 GitHub MCP（`mcp.github.list_issues`）+ Web Search MCP（`mcp.web_search.search`）
- **Auth**：MCP SSE 端点要求 admin bearer token

## Admin UI Changes (P0 修复)

| 路径 | Bug | Fix |
|------|-----|-----|
| `/admin/content/page.tsx:43` | link `/admin/radar_issues` 404 | → `/admin/radar` |
| `/admin/content/[table]/[id]/edit-form.tsx:61,82` | router.push to `/admin/content/{events,tools,venues}` 404 | → `/admin/{events,tools,venues}` |
| `/admin/(authed)/radar/page.tsx:11` | select `severity,scope,detected_at,ai_extracted` 列不存在 | → `id,title,issue,date,summary,source,created_at` |
| `/admin/(authed)/sources/new/form.tsx:14` | useState 仅 4 kind | → 6 kind 包含 flight + html-scrape |
| `src/lib/agent/providers/resolver.ts` | 重复插入 | → SELECT by (provider, name) LIMIT 1, 找到则 update |
| `/admin/(authed)/sources/page.tsx` | failingCount 算从未运行的源 | → 仅统计 last_run_status ∈ {failed, partial} |
| 公开页面 | 排序 toggle 缺失 | → `?sort=asc|desc` + localStorage |

## `/admin/agent` 新页面布局

```
┌────────────────────────────────────────────────────────────────┐
│ Top: Overview Cards (76 runs / 64% success / N self-corrected / M auto-disabled) │
├──────────────┬─────────────────────────────┬───────────────────┤
│ Left (220px) │ Center (main)               │ Right (timeline)  │
│ Source list  │ Current source:             │ Last 30 attempts  │
│ - health     │ - selector history          │ each: time/result │
│ - filter btns│ - last 3 RawItems           │ selector / LLM    │
│              │ - auto-disable alert        │ decision          │
└──────────────┴─────────────────────────────┴───────────────────┘
```

API endpoints:
- `GET /api/admin/agent/memory?source_id=X` → agent_memory list
- `POST /api/admin/agent/retry` body=`{source_id, selector?}` → manual retry
- `POST /api/admin/agent/enable` body=`{source_id}` → re-enable auto-disabled

## Migration Plan (4 Phases)

### Phase 1 (后台 P0 修复 + 数据库地基)
- 修 5 个 404 + radar schema + kind 表单 + 模型去重 + sort toggle
- pgvector 迁移 + `agent_memory` / `extracted_assets` / `opc_content_embeddings`
- 安装 `@mastra/memory` `@mastra/pg` `@mastra/rag`
- `src/mastra/memory.ts` 单例
- `scripts/embed-content.ts` 批量灌入

### Phase 2 (三层 Agent 升级)
- L1 Discovery 注入 memory + 多模态工具
- L2 Curator 全新
- L3 Chat 注入 memory + vector query
- Selector 自学习 + 健康检查自动 disable

### Phase 3 (Workflow + Evals + Admin 页面)
- 5 个 Mastra Workflow
- discovery-quality + chat-relevance eval
- `/admin/agent` 页 + 3 个 API

### Phase 4 (MCP + 文档)
- MCP server + clients
- `/api/mcp` SSE
- README 更新

每 Phase 独立 merge，不打断线上服务。

## Key Risks & Trade-offs

| 风险 | 缓解 |
|------|------|
| pgvector 需 Supabase 付费 | 本地用 Docker Supabase，开发免费；生产前确认 plan |
| RSSHub 公服超时非代码 bug | health-check workflow 自动检测 + disable |
| 73% partial 短期不会清零 | 自学习 + health-check 逐步改善，目标 < 30% |
| `@mastra/rag` API 可能与 1.42 不兼容 | 锁版本 + 失败降级到自定义 vector-query |
| Selector mutation 可能引入回归 | 历史 selector 持久化，可手动重跑回滚 |
| MCP SSE 鉴权 | 必须 admin token，单独 secret，不混用 admin auth |

## Test Strategy

### 单元 (Vitest)
- `selectorCandidateMutation()`：给定历史，返回下个候选
- `upsertModelRow()`：相同 (provider, name) 不重复
- `extractOgImage()`：HTML 解析正确
- `vectorSearch()`：topK 限制 + 分数排序

### 集成 (curl + dev server)
- `/api/admin/auth` → 200 admin
- `/admin/radar` 修后无 PGRST204
- `/admin/sources/new` 含 6 kind
- `/api/admin/agent/memory?source_id=X` 返回时间线
- `/api/mcp` SSE list_sources

### 端到端 (Playwright)
- admin 登录 → 点 Radar 链接 → 200
- 修事件后跳转 → /admin/events 200
- /admin/agent 显示 timeline
- Discover workflow suspend 后 admin approve 恢复

### Smoke
- `scripts/embed-content.ts` 跑一次，幂等
- Health-check cron 跑一次，auto-disable 标记生效

## Verification Checklist

- [ ] OpenSpec validate --strict 通过
- [ ] type-check 通过
- [ ] lint 通过
- [ ] dev server 启动 → /admin 登录 → 所有 P0 路由 200
- [ ] 单元测试通过
- [ ] Playwright 端到端通过
- [ ] 截图：/admin/agent 三栏布局 + time line 渲染
- [ ] MCP /api/mcp SSE 连通 + 鉴权拒绝无 token

## Open Questions

1. pgvector 生产 Supabase plan 是否升级？（本地 Docker 不需要）
2. RSSHub 是否换用其他公服实例或自建？
3. 多模态范围：只 metadata（已选）vs 下载+OCR+embed（不做）
4. Embedding 模型是否固定 text-embedding-3-small？（已选）
