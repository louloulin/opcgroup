---
archived-with: 2026-06-25-mastra-api-key-runtime-truth
status: final
status: final
---
# `mastra-api-key-runtime-truth` — Design

## Context

Mastra agent 模型在 `src/mastra/index.ts` 已被 `getAgentById` override 拦截，每次拿 agent 都调 `withDynamicModel(agent)`，进而调 `resolveMastraModel()`。`resolveMastraModel()` 在 `src/mastra/model-resolver-db.ts` 里实现：先查 `ai_models` 表 `is_default=true AND enabled=true AND api_key NOT LIKE '__set_%'`，找不到再走 env 兜底，env 也没有就返回 `null`。

当前 `ai_models` 表 11 行，**`is_default=true` 的有 0 行**（实测 `check-models.ts`），env 在 Vercel 部署里若没设 `DEEPSEEK_API_KEY` 等，agent 实际是空跑；`scripts/verify-mastra-model.ts` 用的 `sk-verify-only-not-a-real-key` 只能证 resolver 拿到 DB 行，**不证真 LLM 调用**。

admin UI（`/admin/models`）的卡片目前只显示 `has_key=true/false`，把 `__set_*` 占位符和真 key 混在一起；admin 改 form 时切 provider 但 base_url/model_name 仍指上一个 provider 的默认值时，存在 no-op 风险（PATCH 仍按旧值提交）。

目标：把"admin 配真 key → DB 写入 → resolver 拾取 → 真 LLM 调用 → agent 落库" 这条链路在 prod 真跑一次并出 ✅/❌，并把 0 真默认的 silent 退化变成显式告警。

## Goals / Non-Goals

**Goals:**
- admin 配真 key 30s 内可由 smoke 脚本端到端验证（4 步全 ✅）
- admin 列表能一眼看出哪行是 placeholder / empty / real
- `is_default` 切换存在 invariant 强保证：永远 ≥ 1 行 real + default
- 0 真 default 时 cron / manual agent run 写明确 `last_error="no_real_model_configured"`，不再 silent 走空 key
- 文档里有可读的 60s Operational SOP

**Non-Goals:**
- 不引入新依赖
- 不动 chat-v2 / 公开页 / Supabase schema
- 不动 Orchestrator 的 fetcher 层（那是 `data-pipeline-coverage-truth` 范围）
- 不强制 CI 接 `verify-mastra-key-e2e.ts`（只挂 `pnpm verify` 链，开发自检）

## Decisions

### D1. Sentinel object 替代 `null`
- 选：`resolveMastraModel()` 在 "无真 default 且无 env" 时返回 `{ kind: "none", reason: "no_real_model_configured" }`
- 不选 `null`：caller 必须用 `=== null` 判空才能识别，但返回 string 模型时类型 union 已经复杂，再加 `null` 分支容易漏
- 不选 throw：resolver 是被多处 hot path 调用（`/api/chat`, `/api/cron/sync`, `/api/admin/agent/run`, `withDynamicModel`），throw 会让 caller 都要 try/catch
- 类型层面：把 `ModelSpec` union 改成 `ModelSpec | { kind: "none"; reason: string }`，caller 用 `if ("kind" in m && m.kind === "none")` 分流

### D2. 默认模型 invariant 在 PATCH 路由层守
- 选：`/api/admin/models/[id]/default` PATCH 时，如果新行是 `placeholder/empty` 且**没有其他 real default 行**就 409 拒绝
- 不选在数据库层（CHECK 约束 + trigger）：跨 service 不便、迁移成本高
- 不选在 UI 层禁用按钮：UI 绕过（curl）就失效
- 实现位置：`src/app/api/admin/models/[id]/default/route.ts` 入口加一个 `countOtherRealDefaults()` 查询

### D3. 真实 smoke 脚本走 `--key` 或 env，**不读 DB 已存 key**
- 选：`scripts/verify-mastra-key-e2e.ts` 接受 `MASTRA_TEST_API_KEY` env 或 `--key` CLI 参数
- 不选：读 `ai_models` 表里现有的真 key —— 真 key 是用户的付费凭据，脚本不应该打印或重用
- 不选：跑 dry-run 模式（不真调 LLM）—— 这就是当前 `verify-mastra-model.ts` 的缺陷
- 4 步序列：PATCH → resolver 拾取 → 真 LLM ping → 真 agent run 落库

### D4. `key_state` 标签做在 list page server component，不做 client component
- 选：服务端 `page.tsx` 直接 select `api_key` 做 `keyState = startsWith("__set_") ? "placeholder" : api_key ? "real" : "empty"`，传 props 给卡片
- 不选 client side useEffect：会在 hydration 前显示错的样式
- 不选 RPC：增加 schema 维护成本

### D5. `EditModelForm` provider 切换强制刷新建议
- 现有 `onProviderChange` 已经检测 `placeholderModel` 命中才刷新
- 扩成：切换 provider 时**总是**用 `PROVIDER_DEFAULTS[v]` 覆盖 `model_name` 和 `base_url`（除非 admin 在切换后立即手改过）
- 加一个 `userTouchedModelName` state：用户手改后 provider 切换不再覆盖
- 简单可逆，不引入新依赖

### D6. Operational SOP 直接写进 `docs/ARCHITECTURE.md`
- 选：在已有 "AI Models" 段落加 `#### Operational SOP` 子段
- 不选新建 `docs/SOP-MASTRA-KEY.md`：分散文档容易过期
- 不选放 `/admin/models` 页内 inline：内联文档没法在 PR review 时被审到

## Risks / Trade-offs

- **R1**: 引入 sentinel 后，所有 `resolveMastraModel` caller 都要处理新分支 → Mitigation: 在 PR 里 grep 全部 caller 修齐
- **R2**: 真实 smoke 脚本会写 `agent_runs` 表行，污染 dashboard 数据 → Mitigation: 脚本最后 step 5 是 cleanup（删本次 run），并打 `tag="verify-e2e"` 标记方便后续清理
- **R3**: PATCH default 路由 409 可能影响 admin 误操作恢复 → Mitigation: 错误消息明确告诉 admin "先把另一个 real default 设上"
- **R4**: `EditModelForm` 强制覆盖 model_name 可能误改用户已改对的值 → Mitigation: `userTouchedModelName` state 保护

## Migration Plan

1. 部署顺序：先上 sentinel 改造（向后兼容：`null` 仍识别为 "none"）+ smoke 脚本（独立运行）→ 再上 PATCH 409（让 admin 看到拒绝）→ 最后上 UI key_state 和 form 修复
2. 回滚：每个 task 独立 commit，可独立 revert
3. 部署：Vercel 自动部署；smoke 脚本在 dev 跑 ✅ 后再触发 prod cron

## Open Questions

- 是否要把 `verify-mastra-key-e2e.ts` 也跑在 GitHub Actions（用户没要，先不做）？
- `sentinel` 是否要带 `hint: "/admin/models"` 字段到 caller 端（让 chat 错误更友好）？
