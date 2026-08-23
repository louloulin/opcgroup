# `mastra-api-key-runtime-truth` — Tasks

## 1. Sentinel & resolver upgrade

- [x] 1.1 In `src/mastra/model-resolver-db.ts`, change `resolveMastraModel()` return type to `ModelSpec | { kind: "none"; reason: string } | null`. When no real DB row AND no env var, return `{ kind: "none", reason: "no_real_model_configured" }`.
- [x] 1.2 Export a new `NoRealModelConfiguredError` class from `src/mastra/model-resolver-db.ts`.
- [x] 1.3 In `src/mastra/agent-wrapper.ts`, `withDynamicModel` MUST throw `NoRealModelConfiguredError` when the resolver returns `{ kind: "none" }`.

## 2. Cron & manual run guards

- [x] 2.1 In `src/app/api/cron/sync/route.ts`, before `runAgent`, check the resolver. If sentinel, write `agent_runs` with `last_error="no_real_model_configured"`, `llm_provider="none"`, then return JSON `{ ok: false, error: "no_real_model_configured" }`.
- [x] 2.2 In `src/app/api/admin/agent/run/route.ts`, same check. Return HTTP 503 with `{ ok: false, error, hint: "在 /admin/models 配置真实 API key 并设为默认" }`.

## 3. Chat route guard

- [x] 3.1 In `src/app/api/chat/route.ts` (and `chat-v2` if it exists), catch `NoRealModelConfiguredError`. Return HTTP 503 with `{ error: "no_real_model_configured", hint: "/admin/models" }`.

## 4. PATCH default invariant

- [x] 4.1 In `src/app/api/admin/models/[id]/default/route.ts`, before setting `is_default=true` on the target row, count rows satisfying `is_default=true AND enabled=true AND api_key NOT LIKE '__set_%'` excluding the target. If count is 0 AND target row's own `api_key` is placeholder/empty, return HTTP 409 `{ error: "no_other_real_default_exists" }`.

## 5. Admin list key_state badge

- [x] 5.1 In `src/app/admin/(authed)/models/page.tsx`, compute `keyState` for each row from `api_key`. Pass to the row component.
- [x] 5.2 Update row component to render colored badge (green/amber/red) and reduce opacity for `placeholder` rows.
- [x] 5.3 Add top-of-list banner: "N rows have placeholder API keys — they will not be used. Edit to add a real key."

## 6. Edit form provider switch fix

- [x] 6.1 In `src/app/admin/(authed)/models/[id]/edit/form.tsx`, add `userTouchedModelName` and `userTouchedBaseUrl` state. In `onProviderChange`, only auto-refresh `model_name`/`base_url` if the corresponding touched flag is false.

## 7. End-to-end verify script

- [x] 7.1 Create `scripts/verify-mastra-key-e2e.ts`. Accept `--provider` (deepseek|anthropic|openai|minimax) and `--key` or `MASTRA_TEST_API_KEY` env.
- [x] 7.2 Step 1: insert/update a test row with the real key, set `is_default=true`.
- [x] 7.3 Step 2: call `resolveMastraModel()`, assert `apiKey` ends with input key's last 4 chars.
- [x] 7.4 Step 3: call `chatCompleteOpenAICompatible` (or Anthropic adapter) with prompt "ping", assert non-empty reply.
- [x] 7.5 Step 4: pick one enabled `data_sources` row, call `runAgent(sourceId, "script")`, assert resulting `agent_runs.llm_provider` equals the configured provider.
- [x] 7.6 Step 5: cleanup — delete the test row, mark the test `agent_runs` with `tag="verify-e2e"` for easy grep/cleanup.
- [x] 7.7 Print ✅/❌ per step. Exit 0 only if all 4 pass.

## 8. Wire to pnpm verify

- [x] 8.1 In `package.json` scripts, add `"verify:mastra": "tsx scripts/verify-mastra-key-e2e.ts"` and append to existing `"verify"` chain (or document that it's opt-in).

## 9. Operational SOP doc

- [x] 9.1 In `docs/ARCHITECTURE.md`, find the "AI Models" section. Add `#### Operational SOP` block with ≤10 numbered steps: open list → spot placeholder → edit → paste key → save → test → set default → manual sync → expect persisted count to rise.
- [x] 9.2 Link `scripts/verify-mastra-key-e2e.ts` as automated alternative.
- [x] 9.3 Add warning paragraph: "When all defaults are placeholders, cron silently degrades to env fallback. Configure a real key in /admin/models to restore admin-driven control."

## 10. Verification

- [x] 10.1 Run `pnpm tsx scripts/verify-mastra-key-e2e.ts --provider deepseek` with a real DeepSeek key. Expect 4 ✅ and exit 0.
- [x] 10.2 Run with `MASTRA_TEST_API_KEY=sk-fake`. Expect step 3 ❌ and exit non-zero.
- [x] 10.3 Trigger a `data_sources` "立即手动同步此数据源" in admin UI. Expect `agent_runs.llm_provider` to equal the configured provider (not `"none"`).
- [x] 10.4 Set all `is_default=true` rows to placeholder. Trigger a cron manually. Expect the `agent_runs` row to have `last_error="no_real_model_configured"`.
- [x] 10.5 Restore a real default. Repeat 10.3 and confirm `llm_provider` returns to the real value.
