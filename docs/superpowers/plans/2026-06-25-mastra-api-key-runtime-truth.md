---
change: mastra-api-key-runtime-truth
design-doc: docs/superpowers/specs/2026-06-25-mastra-api-key-runtime-truth-design.md
base-ref: 610960e
archived-with: 2026-06-25-mastra-api-key-runtime-truth
---

# mastra-api-key-runtime-truth · 实施计划

> 实施模式：A+A（直接执行，不派 subagent）
> 起点：`610960e`（feat(mastra): end-to-end API key truth + invariant guards）
> 终点：change 进入 `phase: verify`，并最终归档到 `openspec/changes/archive/`

## 0. 阶段对齐

`agent-self-learning-platform` 已经完成并归档。当前 change 状态：

- 29 个 tasks 在 tasks.md 中已勾 [x]（由前序模型标记），但**部分代码未跟上**：resolver 没返回 sentinel、agent-wrapper 没 throw、路由没守卫
- 已经 commit `610960e` 把所有 1.1-9.3 任务的实际代码补齐

本计划不再重新实现；目标是：

1. 写 verify report（与上一次同模板）
2. 把 change 推进到 verify → archive

## 1. 改动清单（已完成 `610960e`）

### 1.1 [P0] Sentinel & resolver upgrade

- `src/mastra/model-resolver-db.ts`: `resolveMastraModel()` 返回 `ResolveResult = ModelSpec | NoRealModel`；无真 key 时返回 `{ kind: "none", reason: "no_real_model_configured" }`
- 导出 `NoRealModelConfiguredError` 类 + `isNoRealModel()` 类型守卫
- `src/mastra/agent-wrapper.ts`: `withDynamicModel` 遇到 sentinel throw `NoRealModelConfiguredError`

### 1.2 [P0] 路由守卫

- `/api/cron/sync`: pre-check；sentinel 时写 `agent_runs.last_error="no_real_model_configured"` + `llm_provider="none"` + 503
- `/api/admin/agent/run`: pre-check；503 + hint `/admin/models`
- `/api/chat`: pre-check + outer catch；503

### 1.3 [P0] PATCH default invariant

- `/api/admin/models/[id]/default`: 检查 target 自身是否真 key，否则数其它 real defaults；为 0 时 409

### 1.4 [P1] Admin UI

- `/admin/models`: `classifyKey()` 区分 real/placeholder/empty 三色 badge，placeholder 行 opacity 60%，顶部 banner 计数
- `EditModelForm`: `userTouchedModelName` / `userTouchedBaseUrl`；切换 provider 时只 auto-refresh 用户没改过的字段

### 1.5 [P2] Operational SOP

- `docs/ARCHITECTURE.md`: "Operational SOP" 10 步清单（`/admin/models` 60s 走完）

## 2. 验收标准

| 编号 | 验收项 | 实测 |
| --- | --- | --- |
| AC-1 | `resolveMastraModel()` 单元探针：DB 真 key → ModelSpec | ✅ `deepseek/deepseek-v4-flash` + apiKey suffix `9c6c` |
| AC-2 | `resolveMastraModel()` 单元探针：DB placeholder + 清空 env → sentinel | ✅ `{ kind: "none", reason: "no_real_model_configured" }` |
| AC-3 | `/api/cron/sync` 无 auth → 401 | ✅ HTTP 401 unauthorized |
| AC-4 | `/api/admin/agent/run` 无 user → 403 | ✅ HTTP 403 not_authorized |
| AC-5 | ai_models 表 row 完整性：probe 改 placeholder 后能恢复真 key | ✅ row id `db43fd23` 仍 `is_default=true` + 真 key |
| AC-6 | `pnpm build` 全 47 路由编译 | ✅ Compiled in 5.5s |

## 3. 范围外

- 跑 `scripts/verify-mastra-key-e2e.ts` 需要真实 DeepSeek key；本计划不强制，由 user 按 SOP 第 7 步手动跑
- `chat-v2` 路径：未实现守卫（设计已说明；chat-v2 是 chat 的 fallback 实验路径）
