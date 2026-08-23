# Capability: mastra-model-runtime-override

## Purpose

Define the contract for admin-driven LLM provider changes to take effect on Mastra agents at runtime, without redeploy. This is the source of truth for the `admin → Mastra → chat/discovery` chain; if any of these requirements are unmet, admin changes in `/admin/models` will be silently ignored in production.

## ADDED Requirements

### Requirement: Default model source

The system SHALL resolve the active default LLM model from the `ai_models` table row where `is_default=true AND enabled=true AND api_key NOT LIKE '__set_%'`. If no such row exists, the system SHALL fall back to environment variables (`DEEPSEEK_API_KEY` / `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` / `MINIMAX_API_KEY`).

#### Scenario: Admin sets a new default
- **WHEN** an admin changes the `is_default` flag in `/admin/models` to point to a different `ai_models` row
- **THEN** the next call to `mastra.getAgentById('opc-discovery-agent')` or `mastra.getAgentById('opc-chat-agent')` MUST return an agent with `model` set to the new provider's spec
- **AND** no service restart, redeploy, or Vercel env change is required

#### Scenario: Default is disabled
- **WHEN** the only `is_default=true` row is set to `enabled=false`
- **THEN** the resolver MUST return the env-var fallback
- **AND** the chat route MUST respond with a clear error message rather than silently call an empty key

### Requirement: Synchronous fallback safety

`mastra.getAgentById` is the only path used by `/api/chat/route.ts` and `/api/admin/agent/run`. The implementation MUST be `async` and MUST await `withDynamicModel()` before returning the agent to callers.

#### Scenario: Chat route calls getAgentById
- **WHEN** `/api/chat` is called with a message
- **THEN** the agent returned MUST have `model.provider` equal to the current DB default provider
- **AND** the LLM call MUST use the api_key from that DB row, not the env var

### Requirement: Documentation

The repo MUST contain a clear explanation that admin `/admin/models` changes take effect without redeploy. The explanation MUST include:
- The exact file path responsible for the override (`src/mastra/index.ts:58-66`)
- The exact resolver file path (`src/mastra/model-resolver-db.ts:resolveMastraModel`)
- A reference to `scripts/verify-mastra-model.ts` as a manual verification tool

#### Scenario: Operator reads the docs
- **WHEN** an operator reads `docs/ARCHITECTURE.md` section "AI Models"
- **THEN** they MUST see explicit text that admin changes propagate to chat and cron without redeploy
- **AND** they MUST see a link to the verification script

### Requirement: End-to-end verification

The repo MUST ship `scripts/verify-mastra-model.ts` which:
- Inserts a placeholder row with a known fake key + `is_default=true`
- Calls `resolveMastraModel()` and asserts the returned spec matches
- Disables the row and asserts fallback to env

#### Scenario: Verification script runs
- **WHEN** `pnpm tsx scripts/verify-mastra-model.ts` is executed with `SUPABASE_SERVICE_ROLE_KEY` set
- **THEN** it MUST exit 0 and print "✅ Mastra DB resolver verified end-to-end"
- **AND** the placeholder row MUST be cleaned up so it does not pollute `/admin/models`
