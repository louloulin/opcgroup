# mastra-model-runtime-override Specification

## Purpose
admin 在 `/admin/models` 切换默认 LLM provider / api_key 后，**无需 Vercel redeploy** 即可对生产环境的 chat UI（`/api/chat`）与 cron 同步（orchestrator + normalizeWithLLM）实时生效。链路：`ai_models` 行（DB）→ `resolveMastraModel()` → `withDynamicModel(getAgentById)` override。
## Requirements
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

### Requirement: End-to-end verification

The repo MUST ship `scripts/verify-mastra-model.ts` which:
- Inserts a placeholder row with a known fake key + `is_default=true`
- Calls `resolveMastraModel()` and asserts the returned spec matches
- Disables the row and asserts fallback to env

#### Scenario: Verification script runs
- **WHEN** `pnpm tsx scripts/verify-mastra-model.ts` is executed with `SUPABASE_SERVICE_ROLE_KEY` set
- **THEN** it MUST exit 0 and print "✅ Mastra DB resolver verified end-to-end"
- **AND** the placeholder row MUST be cleaned up so it does not pollute `/admin/models`

