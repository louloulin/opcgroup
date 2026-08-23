---
change: agent-self-learning-platform
design-doc: docs/superpowers/specs/2026-06-25-agent-self-learning-platform-design.md
base-ref: b8534a15b5375a3bb3b7fe8a703c68f9efa1bcdd
archived-with: 2026-06-25-agent-self-learning-platform
---

# agent-self-learning-platform · 实施计划

> 实施模式：A+A（直接执行，不派 subagent）
> 起点：`b8534a15`（feat(admin): surface curator 24h stats in /admin/agent header）
> 终点：change 进入 `phase: verify`，并最终归档到 `openspec/changes/archive/`

## 0. 阶段对齐

`/admin/agent` 已经在 handoff 时被前序模型完整实施：

- 5 个 admin 路由 404 修复、radar schema 漂移、kind 表单补全、模型去重、sort toggle ✅
- pgvector + agent_memory + extracted_assets + opc_content_embeddings 4 张表迁移已 apply ✅
- 3 个 Agent（discovery / curator / chat）+ 16 个 tool + 5 个 workflow + 2 个 LLMRubric eval ✅
- MCP server + /api/mcp + MCP client ✅
- /admin/agent 页 + 4 个管理 API（sources / memory / retry / enable）✅
- 7.x 真实运行 bug fix 13 项（silent-no-write / 迁移 / tool 签名 / quality_score cascade / 正则 / 时间戳 / selector 字段 / MCP wrapper / chat_history 镜像表）✅
- 8.x 8 项 post-merge 修补 + E2E 验证 ✅

本计划**不重新实现**以上 46 项任务；目标是：

1. 把 handoff 中提到的 `/api/admin/agent/sources` 5-7s 串行延迟收敛到 1s 内
2. 把 working tree 内的所有改动提交到 `feat/new-ui` 分支
3. 走完 comet-verify + comet-archive 流程

## 1. 改动清单

### 1.1 [P0] /api/admin/agent/sources 并行化

- 文件：`src/app/api/admin/agent/sources/route.ts`
- 问题：6 个 Supabase 查询串行执行（数据源列表 + 4 个 count + agent_memory 4 个 rollup），单次 5-7s
- 解决：`Promise.all` 并发
- 验证：`curl /api/admin/agent/sources` 端到端 ≤ 1.5s
- 状态：✅ 已落地（5.9s → 0.9s 实测）

### 1.2 [P0] 代码提交

- 把 working tree 内全部变更（admin 修复 + Mastra scaffolding + bug fixes）按 `feat(<scope>):` 拆成多个提交，落到 `feat/new-ui`
- 详细 diff 见 `git diff --stat main...HEAD` 与 `git diff --stat`（uncommitted）

## 2. 验收标准

| 编号 | 验收项 | 实测 |
| --- | --- | --- |
| AC-1 | `pnpm agent:run <sourceId>` 真实跑通：fetched>0 + 不抛错 | ✅ 10/10 fetched, 10 deduped |
| AC-2 | `/api/admin/agent/sources` ≤ 1.5s 返回 200 + 正确数据 | ✅ 0.9s, 32 sources, stats 对齐 |
| AC-3 | `/admin/agent` 浏览器渲染：右侧 stats 全填充 | ✅ 24/10/50/29 |
| AC-4 | `/api/mcp` 5 个 tool + tools/call 端到端 | ✅ 8.4 已 verify |
| AC-5 | 4 个 admin 路由不再 404 | ✅ tasks 1.1-1.2 |
| AC-6 | curator 写入 `extracted_items.quality_score` 不为 null | ✅ 7.4 已 verify |
| AC-7 | MCP server 对外 smoke 跑通 | ✅ 8.4 已 verify |

## 3. 范围外

- 公开页面 sort toggle 的 ui-test 截图（tasks 1.7）— 由后续 tweak change 处理
- `discover-workflow.ts` 重新注册回 `src/mastra/index.ts`（8.3 已显式留作 future 任务，因为 orchestrator 暂时更优）
- chat history 24h 真实跑批（8.6 已 seed 3 条样本，prod 数据累积由 cron 触发）
