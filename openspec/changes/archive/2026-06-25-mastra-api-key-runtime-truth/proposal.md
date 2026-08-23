# `mastra-api-key-runtime-truth` — Proposal

## Why

`mastra-model-runtime-override` 和 `model-edit-page` 两个归档 change 已经把 "admin 在 `/admin/models` 改 key → DB 写入 → resolver 拾取" 的**机制**建好了，但当前没有任何 artifact 真正证明 admin 配置的 key 在生产链路上**跑通了真实的 LLM 调用**。`scripts/verify-mastra-model.ts` 用 `sk-verify-only-not-a-real-key` 这类假 key 注入，只证 resolver 返回了 DB 行，**不证真 LLM 调用**，更不证 cron 路径用了这个 key。同时 `ai_models` 表里 `is_default=true` 的行数当前是 **0**（`check-models.ts` 实测输出 `WARNING: No default model set!`），所以线上 `runAgent()` / `getAgentById()` 实际走 env 兜底；如果 Vercel 上没设 `DEEPSEEK_API_KEY` 等，agent 是空跑。

用户在 goal 里标了"**优先真实的支持 admin 下配置 mastra 的 api-key**"，这一关必须真正端到端可验证，而不是"机制存在"。

## What Changes

- 新增 `scripts/verify-mastra-key-e2e.ts`：以**真实** API key（DeepSeek 或 Anthropic 任一）端到端跑 4 步并打印 ✅/❌
- 在 `ai_models` 表里确保**至少 1 行**满足 `is_default=true AND enabled=true AND api_key NOT LIKE '__set_%'`；当这 3 个条件都不满足时给出明确诊断
- 修复 `ai_models` 列表页 `/admin/models` 的 `has_key=true` 误导：admin list 卡片上区分显示 `key_state ∈ {real, placeholder, empty}`，并把 placeholder 行视觉上灰化
- 修复 `EditModelForm` 在 "admin 输错 provider 但 base_url 仍是上一个 provider 的默认值" 时的潜在 no-op 风险（harness：form 切换 provider 时如果 base_url/model_name 还指着上一个 provider，强制刷新建议值；admin 不改 → PATCH 仍按用户当前值提交）
- 在 `docs/ARCHITECTURE.md` "AI Models" 段落补一段 "Operational SOP"：admin 如何在 60s 内完成"改 key → 测试 → 设默认 → 触发 run" 的清单
- 把 `verify-mastra-key-e2e.ts` 接入 `pnpm verify` 脚本链（不接 CI 强门禁，只作为开发自检）

## Capabilities

### New Capabilities
- `mastra-api-key-runtime-truth`: 端到端可验证 "admin 配置 → DB 写入 → resolver 拾取 → 真 LLM 调用 → agent run 落库"。包含一个真实 key 的 smoke 脚本 + admin UI 状态区分 + 默认模型强保证 + Operational SOP 文档。

### Modified Capabilities
- `mastra-model-runtime-override`: 在 "Default model source" Requirement 下追加 Scenario：当所有 `is_default=true` 行都是 placeholder 时，系统 MUST 在 `/api/cron/sync` 与 `/api/admin/agent/run` 入口打印明确告警到 `agent_runs.last_error` 字段，而不是静默走 env 兜底。

## Impact

- 新文件：`scripts/verify-mastra-key-e2e.ts`
- 修改文件：
  - `src/app/admin/(authed)/models/page.tsx`（list 卡片显示 `key_state`）
  - `src/app/admin/(authed)/models/[id]/edit/form.tsx`（provider 切换时强制刷新 base_url/model_name 建议）
  - `src/app/api/cron/sync/route.ts`（前置检查 default 模型状态，placeholder 状态写入 `agent_runs.last_error`）
  - `src/app/api/admin/agent/run/route.ts`（同上）
  - `src/mastra/model-resolver-db.ts`（当 DB 全部 placeholder 时返回带 marker 的对象，让 caller 能识别"无真 key"）
  - `docs/ARCHITECTURE.md` "AI Models" 段落（新增 Operational SOP）
  - `package.json`（`pnpm verify` 链）
- 数据库：`ai_models` 表无 schema 变化（只改 data）
- 风险面：低；不引入新依赖；不破坏现有 chat / cron 路径
