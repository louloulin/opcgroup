# Comet Design Handoff

- Change: mastra-api-key-runtime-truth
- Phase: design
- Mode: compact
- Context hash: 21db086715d802e92b9bd7787bc3ad44a60d2de0f96c103b1830c4e73a1b3b57

Generated-by: comet-handoff.sh

OpenSpec remains the canonical capability spec. This handoff is a deterministic, source-traceable context pack, not an agent-authored summary.

## openspec/changes/mastra-api-key-runtime-truth/proposal.md

- Source: openspec/changes/mastra-api-key-runtime-truth/proposal.md
- Lines: 1-38
- SHA256: a36952888b63033067678ae5b44c07c02a56c0835494c6e4c9a207b3db668842

```md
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
```

## openspec/changes/mastra-api-key-runtime-truth/design.md

- Source: openspec/changes/mastra-api-key-runtime-truth/design.md
- Lines: 1-80
- SHA256: bddda6565d5ddf7e00e84fd305cb6a1f7f90e2d3f644c3050ebecf519a774581

```md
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
```

## openspec/changes/mastra-api-key-runtime-truth/tasks.md

- Source: openspec/changes/mastra-api-key-runtime-truth/tasks.md
- Lines: 1-58
- SHA256: 1fa844a875dff4d89f33aeb02a3bbcd2f11e8363f0de14a5b19863f8f86a9761

```md
# `mastra-api-key-runtime-truth` — Tasks

## 1. Sentinel & resolver upgrade

- [ ] 1.1 In `src/mastra/model-resolver-db.ts`, change `resolveMastraModel()` return type to `ModelSpec | { kind: "none"; reason: string } | null`. When no real DB row AND no env var, return `{ kind: "none", reason: "no_real_model_configured" }`.
- [ ] 1.2 Export a new `NoRealModelConfiguredError` class from `src/mastra/model-resolver-db.ts`.
- [ ] 1.3 In `src/mastra/agent-wrapper.ts`, `withDynamicModel` MUST throw `NoRealModelConfiguredError` when the resolver returns `{ kind: "none" }`.

## 2. Cron & manual run guards

- [ ] 2.1 In `src/app/api/cron/sync/route.ts`, before `runAgent`, check the resolver. If sentinel, write `agent_runs` with `last_error="no_real_model_configured"`, `llm_provider="none"`, then return JSON `{ ok: false, error: "no_real_model_configured" }`.
- [ ] 2.2 In `src/app/api/admin/agent/run/route.ts`, same check. Return HTTP 503 with `{ ok: false, error, hint: "在 /admin/models 配置真实 API key 并设为默认" }`.

## 3. Chat route guard

- [ ] 3.1 In `src/app/api/chat/route.ts` (and `chat-v2` if it exists), catch `NoRealModelConfiguredError`. Return HTTP 503 with `{ error: "no_real_model_configured", hint: "/admin/models" }`.

## 4. PATCH default invariant

- [ ] 4.1 In `src/app/api/admin/models/[id]/default/route.ts`, before setting `is_default=true` on the target row, count rows satisfying `is_default=true AND enabled=true AND api_key NOT LIKE '__set_%'` excluding the target. If count is 0 AND target row's own `api_key` is placeholder/empty, return HTTP 409 `{ error: "no_other_real_default_exists" }`.

## 5. Admin list key_state badge

- [ ] 5.1 In `src/app/admin/(authed)/models/page.tsx`, compute `keyState` for each row from `api_key`. Pass to the row component.
- [ ] 5.2 Update row component to render colored badge (green/amber/red) and reduce opacity for `placeholder` rows.
- [ ] 5.3 Add top-of-list banner: "N rows have placeholder API keys — they will not be used. Edit to add a real key."

## 6. Edit form provider switch fix

- [ ] 6.1 In `src/app/admin/(authed)/models/[id]/edit/form.tsx`, add `userTouchedModelName` and `userTouchedBaseUrl` state. In `onProviderChange`, only auto-refresh `model_name`/`base_url` if the corresponding touched flag is false.

## 7. End-to-end verify script

- [ ] 7.1 Create `scripts/verify-mastra-key-e2e.ts`. Accept `--provider` (deepseek|anthropic|openai|minimax) and `--key` or `MASTRA_TEST_API_KEY` env.
- [ ] 7.2 Step 1: insert/update a test row with the real key, set `is_default=true`.
- [ ] 7.3 Step 2: call `resolveMastraModel()`, assert `apiKey` ends with input key's last 4 chars.
- [ ] 7.4 Step 3: call `chatCompleteOpenAICompatible` (or Anthropic adapter) with prompt "ping", assert non-empty reply.
- [ ] 7.5 Step 4: pick one enabled `data_sources` row, call `runAgent(sourceId, "script")`, assert resulting `agent_runs.llm_provider` equals the configured provider.
- [ ] 7.6 Step 5: cleanup — delete the test row, mark the test `agent_runs` with `tag="verify-e2e"` for easy grep/cleanup.
- [ ] 7.7 Print ✅/❌ per step. Exit 0 only if all 4 pass.

## 8. Wire to pnpm verify

- [ ] 8.1 In `package.json` scripts, add `"verify:mastra": "tsx scripts/verify-mastra-key-e2e.ts"` and append to existing `"verify"` chain (or document that it's opt-in).

## 9. Operational SOP doc

- [ ] 9.1 In `docs/ARCHITECTURE.md`, find the "AI Models" section. Add `#### Operational SOP` block with ≤10 numbered steps: open list → spot placeholder → edit → paste key → save → test → set default → manual sync → expect persisted count to rise.
- [ ] 9.2 Link `scripts/verify-mastra-key-e2e.ts` as automated alternative.
- [ ] 9.3 Add warning paragraph: "When all defaults are placeholders, cron silently degrades to env fallback. Configure a real key in /admin/models to restore admin-driven control."

## 10. Verification

- [ ] 10.1 Run `pnpm tsx scripts/verify-mastra-key-e2e.ts --provider deepseek` with a real DeepSeek key. Expect 4 ✅ and exit 0.
- [ ] 10.2 Run with `MASTRA_TEST_API_KEY=sk-fake`. Expect step 3 ❌ and exit non-zero.
- [ ] 10.3 Trigger a `data_sources` "立即手动同步此数据源" in admin UI. Expect `agent_runs.llm_provider` to equal the configured provider (not `"none"`).
- [ ] 10.4 Set all `is_default=true` rows to placeholder. Trigger a cron manually. Expect the `agent_runs` row to have `last_error="no_real_model_configured"`.
- [ ] 10.5 Restore a real default. Repeat 10.3 and confirm `llm_provider` returns to the real value.
```

## openspec/changes/mastra-api-key-runtime-truth/specs/mastra-api-key-runtime-truth/spec.md

- Source: openspec/changes/mastra-api-key-runtime-truth/specs/mastra-api-key-runtime-truth/spec.md
- Lines: 1-61
- SHA256: e005f47a1b5ecc654441fdb6a271e77ef9e9f4abe84a156bb037314e5e4d6e10

```md
# `mastra-api-key-runtime-truth` Specification

## Purpose
让 admin 在 `/admin/models` 编辑表单填入**真实** API key 后，整个采集 + 对话链路在 60 秒内确实用该 key 跑通真实 LLM 调用（而不是 resolver 路径假阳性、env 兜底假阴性、或占位符漂过）。包含：一个真 e2e smoke 脚本、admin UI 区分 `key_state`、`is_default=true AND enabled=true AND api_key NOT LIKE '__set_%'` 强保证、Operational SOP 文档。

## ADDED Requirements

### Requirement: End-to-end verification script exists
The system MUST provide `scripts/verify-mastra-key-e2e.ts` which, given a real API key (read from `MASTRA_TEST_API_KEY` env var or `--key` CLI arg), performs 4 steps in order and prints a ✅ / ❌ for each: (1) PATCH the key into a test `ai_models` row with `is_default=true`; (2) call `resolveMastraModel()` and assert the returned `apiKey` ends with the input key's last 4 chars; (3) actually call the LLM with `chatCompleteOpenAICompatible` / `chatCompleteAnthropic` and assert the reply is non-empty and not a provider error; (4) run `runAgent(undefined, "script")` against one enabled `data_sources` row and assert at least one `agent_runs` row has `llm_provider` equal to the configured provider. The script MUST exit 0 only if all 4 steps pass.

#### Scenario: Admin runs the e2e with a real DeepSeek key
- **WHEN** operator runs `MASTRA_TEST_API_KEY=sk-real-... pnpm tsx scripts/verify-mastra-key-e2e.ts --provider deepseek`
- **THEN** the script logs ✅ for all 4 steps
- **AND** exits 0
- **AND** prints a final summary line with the persisted `ai_models.id` and the `agent_runs.id` produced

#### Scenario: Admin runs the e2e with a fake key
- **WHEN** operator runs the same command with `MASTRA_TEST_API_KEY=sk-fake-...`
- **THEN** step 3 fails with a 401/403 from the LLM provider
- **AND** the script logs ❌ with the provider's error message
- **AND** exits non-zero

### Requirement: Admin UI distinguishes key_state
The list page `/admin/models` MUST render, for each row, a `key_state` badge with one of three values: `real` (api_key non-empty and not starting with `__set_`), `placeholder` (starts with `__set_`), or `empty` (null or empty). Rows with `key_state=placeholder` MUST be visually de-emphasized (e.g., 50% opacity or muted text) so admin can spot them at a glance.

#### Scenario: Admin opens the models list with mixed states
- **WHEN** admin navigates to `/admin/models` and the `ai_models` table contains 1 `real` row, 8 `placeholder` rows, 2 `empty` rows
- **THEN** each row shows a colored badge: green for `real`, amber for `placeholder`, red for `empty`
- **AND** the 8 placeholder rows render at reduced opacity
- **AND** the top of the list shows a banner: "N rows have placeholder API keys — they will not be used. Edit to add a real key."

### Requirement: At least one real default model is guaranteed
The system MUST guarantee that at any point in time, at least one `ai_models` row satisfies `is_default=true AND enabled=true AND api_key NOT LIKE '__set_%'`. If the `PATCH /api/admin/models/[id]/default` route is called and no other row satisfies this invariant, the route MUST reject the call with HTTP 409 and an error message "no_other_real_default_exists".

#### Scenario: Admin tries to default-enable the only real key
- **WHEN** admin clicks "设为默认" on a placeholder row
- **AND** the only `real` row has `is_default=false`
- **THEN** the API returns 409 with `error: "no_other_real_default_exists"`
- **AND** the UI shows: "先把另一个真实 key 的行设为默认，再禁用当前的"

#### Scenario: Admin enables a fresh key
- **WHEN** admin adds a new `ai_models` row via `/admin/models/new` with a real key, marks it enabled, and clicks "设为默认"
- **THEN** the new row becomes `is_default=true`
- **AND** any previous default row is set to `is_default=false`
- **AND** the next `resolveMastraModel()` call returns the new row

### Requirement: Provider switch in edit form refreshes suggestions
The `EditModelForm` at `/admin/models/[id]/edit` MUST, when admin changes the `provider` select, re-suggest the matching `model_name` and `base_url` defaults from `PROVIDER_DEFAULTS[v]`, **even if the current field values still match a previous provider's defaults**. After provider change, if admin saves without further edits, the PATCH payload MUST contain the newly suggested `model_name` and `base_url`.

#### Scenario: Admin changes provider and saves
- **WHEN** admin edits an OpenAI row, changes provider to "deepseek", and clicks "保存修改" without touching other fields
- **THEN** the PATCH payload includes `model_name: "deepseek-chat"` and `base_url: "https://api.deepseek.com/v1"`
- **AND** the saved row's `provider` is `deepseek`, not `openai`

### Requirement: Operational SOP is documented
The file `docs/ARCHITECTURE.md` section "AI Models" MUST contain an "Operational SOP" subsection that, in at most 10 numbered steps, walks an admin through: open `/admin/models` → identify a `placeholder` row → click 编辑 → paste a real key → click 保存 → click 测试 (expect 200 + reply text) → click 设为默认 → return to `/admin/sources` → click 立即手动同步此数据源 → expect `last_persisted_count` to increase. The SOP MUST be a single `#### Operational SOP` block, no more than 80 lines.

#### Scenario: Operator follows the SOP
- **WHEN** an admin opens `docs/ARCHITECTURE.md` and reads the "AI Models → Operational SOP" section
- **THEN** they can complete the full cycle in under 5 minutes without reading any code
- **AND** the SOP links to `scripts/verify-mastra-key-e2e.ts` as an optional automated alternative
```

## openspec/changes/mastra-api-key-runtime-truth/specs/mastra-model-runtime-override/spec.md

- Source: openspec/changes/mastra-api-key-runtime-truth/specs/mastra-model-runtime-override/spec.md
- Lines: 1-52
- SHA256: 628746249184dfc1205f8c3ebb1596384426e64b19abe4a84deff43b9d8901bf

```md
# `mastra-model-runtime-override` Specification (delta)

## MODIFIED Requirements

### Requirement: Default model source
The system SHALL resolve the active default LLM model from the `ai_models` table row where `is_default=true AND enabled=true AND api_key NOT LIKE '__set_%'`. If no such row exists, the system SHALL fall back to environment variables (`DEEPSEEK_API_KEY` / `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` / `MINIMAX_API_KEY`). **If the env fallback also yields no real key, the system MUST mark the `agent_runs` row with `last_error="no_real_model_configured"` and `llm_provider="none"` instead of silently proceeding with an empty key.**

#### Scenario: Admin sets a new default
- **WHEN** an admin changes the `is_default` flag in `/admin/models` to point to a different `ai_models` row
- **THEN** the next call to `mastra.getAgentById('opc-discovery-agent')` or `mastra.getAgentById('opc-chat-agent')` MUST return an agent with `model` set to the new provider's spec
- **AND** no service restart, redeploy, or Vercel env change is required

#### Scenario: Default is disabled
- **WHEN** the only `is_default=true` row is set to `enabled=false`
- **THEN** the resolver MUST return the env-var fallback
- **AND** the chat route MUST respond with a clear error message rather than silently call an empty key

#### Scenario: No real default anywhere
- **WHEN** the DB has zero `is_default=true AND enabled=true AND api_key NOT LIKE '__set_%'` rows
- **AND** no env var (`DEEPSEEK_API_KEY` / `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` / `MINIMAX_API_KEY`) is set
- **THEN** `resolveMastraModel()` MUST return a sentinel `{ kind: "none", reason: "no_real_model_configured" }` object (not `null` and not a string form)
- **AND** `/api/cron/sync` MUST write the cron `agent_runs` row with `last_error="no_real_model_configured"` and `llm_provider="none"`
- **AND** `/api/admin/agent/run` MUST respond with HTTP 503 and body `{ ok: false, error: "no_real_model_configured", hint: "在 /admin/models 配置真实 API key 并设为默认" }`

### Requirement: Synchronous fallback safety

`mastra.getAgentById` is the only path used by `/api/chat/route.ts` and `/api/admin/agent/run`. The implementation MUST be `async` and MUST await `withDynamicModel()` before returning the agent to callers. **When `withDynamicModel` detects the sentinel `kind: "none"` return, it MUST throw `NoRealModelConfiguredError` rather than mutating `agent.model` to `undefined` (which would cause Mastra to use its compile-time defaults and silently drop the LLM call).**

#### Scenario: Chat route calls getAgentById
- **WHEN** `/api/chat` is called with a message
- **THEN** the agent returned MUST have `model.provider` equal to the current DB default provider
- **AND** the LLM call MUST use the api_key from that DB row, not the env var

#### Scenario: Chat route with no real model
- **WHEN** `/api/chat` is called and `resolveMastraModel()` returns the `kind: "none"` sentinel
- **THEN** `withDynamicModel` throws `NoRealModelConfiguredError`
- **AND** the chat route catches it and returns HTTP 503 with `{ error: "no_real_model_configured" }`
- **AND** the response includes a `hint` field pointing to `/admin/models`

### Requirement: Documentation

The repo MUST contain a clear explanation that admin `/admin/models` changes take effect without redeploy. The explanation MUST include:
- The exact file path responsible for the override (`src/mastra/index.ts:58-66`)
- The exact resolver file path (`src/mastra/model-resolver-db.ts:resolveMastraModel`)
- A reference to `scripts/verify-mastra-key-e2e.ts` as the **authoritative** verification tool (replacing the legacy `verify-mastra-model.ts` which uses fake keys)
- A reference to the new "Operational SOP" subsection

#### Scenario: Operator reads the docs
- **WHEN** an operator reads `docs/ARCHITECTURE.md` section "AI Models"
- **THEN** they MUST see explicit text that admin changes propagate to chat and cron without redeploy
- **AND** they MUST see a link to the verification script
- **AND** they MUST see a warning that "no real default" state silently degrades to env fallback
```

