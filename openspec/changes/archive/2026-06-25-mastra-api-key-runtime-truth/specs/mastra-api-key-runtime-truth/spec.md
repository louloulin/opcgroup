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
