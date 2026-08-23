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
