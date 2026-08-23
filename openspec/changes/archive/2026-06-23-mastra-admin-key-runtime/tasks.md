## 1. Documentation

- [x] 1.1 Update `src/mastra/agents/opc-discovery-agent.ts` JSDoc above `model: resolveMastraModelFromEnv()`: add "fallback only — runtime override in src/mastra/index.ts:58-66 via withDynamicModel(getAgentById)"
- [x] 1.2 Same JSDoc update on `src/mastra/agents/opc-chat-agent.ts:5,41`
- [x] 1.3 Add JSDoc to `src/mastra/index.ts:82` `getAgentSync()` explaining "no DB lookup; only env fallback. Prefer `getAgent()` for chat/cron paths"
- [x] 1.4 Add new section "AI Models — Admin Runtime Override" to `docs/ARCHITECTURE.md` with: override path diagram, link to `scripts/verify-mastra-model.ts`, and one-line operator note "admin changes in /admin/models take effect on the next chat or cron call, no redeploy needed"

## 2. Verification tooling

- [x] 2.1 Add `--json` flag to `scripts/verify-mastra-model.ts` so it prints `{ok, dbModel, envFallback, errors}` instead of plain prose; keep plain output as default
- [x] 2.2 Add a "Manual Playwright e2e" markdown guide at `docs/E2E-ADMIN-SWITCH-MODEL.md`: steps to log into /admin/models, switch default, call /api/chat, and verify provider via response header `X-LLM-Provider` (or DB `agent_runs.llm_provider`)
- [~] 2.3 (Optional) Add a Playwright spec file `tests/e2e/admin-switch-model.spec.ts` that automates the above; gate by env var `E2E_ADMIN_TEST=1` so CI without credentials skips

## 3. Quality gate

- [x] 3.1 Run `pnpm exec tsc --noEmit` — no new type errors (pre-existing Mastra `model.id` template string type errors are out of scope)
- [x] 3.2 Run `pnpm exec tsx scripts/verify-mastra-model.ts` with `.env.prod` loaded — exit 0, "✅ Mastra DB resolver verified end-to-end"
- [x] 3.3 Run `pnpm exec next build` — production build succeeds
- [ ] 3.4 Commit + push to `feat/new-ui`, deploy via `vercel deploy --prod --yes`, verify Vercel status `READY`

## 4. Spec alignment

- [x] 4.1 All four REQUIREMENTS in `specs/mastra-model-runtime-override/spec.md` are covered by tasks above (Default model source → 1.x + 2.1 + 2.2; Synchronous fallback safety → 1.3; Documentation → 1.4; E2E verification → 2.x)
- [ ] 4.2 Mark all tasks complete before requesting archive
