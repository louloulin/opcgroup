## 1. Schema

- [ ] 1.1 Create `supabase/migrations/20260824000001_chat_history_rls.sql`: enable RLS + owner SELECT/INSERT policies
- [ ] 1.2 Create `supabase/migrations/20260824000002_audit_log.sql`: `audit_log` table with `subject_kind` enum + indexes + no-policy
- [ ] 1.3 Create `supabase/migrations/20260824000003_agent_tables.sql`: `agents`, `agent_runs`, `agent_reputation` + RLS + RPC `opc_register_agent`, `opc_record_agent_run`
- [ ] 1.4 Run `supabase db reset` locally; verify all migrations apply cleanly

## 2. Auth + observability helpers

- [ ] 2.1 Create `src/lib/auth/guard.ts`: `requireUser(req)`, `requireAdmin(req)` returning `{ user }` or `NextResponse` 401/403
- [ ] 2.2 Create `src/lib/observability/log.ts`: `logError(scope, err, ctx?)` wrapper; if `SENTRY_DSN` set, push breadcrumb
- [ ] 2.3 Create `src/lib/env.ts`: `requireEnv(name)`; typed accessors `env.SUPABASE_SERVICE_ROLE_KEY`, `env.OPC_FINGERPRINT_SALT`
- [ ] 2.4 Create `src/lib/audit/record.ts`: `recordAudit({ subjectKind, subjectId, action, targetKind?, targetId?, metadata?, req? })`
- [ ] 2.5 Create `src/lib/supabase/escape.ts`: `escapeLike(input: string): string` neutralising `%` `_` `,`

## 3. Agent routes (Q-01)

- [ ] 3.1 `src/app/api/agents/[id]/route.ts`: wrap with `requireUser`; SELECT returns only active agents
- [ ] 3.2 `src/app/api/agents/[id]/chat/route.ts`: `requireUser`; on success call `opc_record_agent_run` then `recordAudit('user.chat_agent', agentId)`
- [ ] 3.3 `src/app/api/agents/[id]/delegate/route.ts`: `requireUser` + scope check; `recordAudit('user.delegate_agent', agentId, { task })`
- [ ] 3.4 `src/app/api/admin/agent/enable/route.ts`: `requireAdmin`; `recordAudit('admin.agent_enable', agentId)`
- [ ] 3.5 `src/app/api/admin/agent/retry/route.ts`: `requireAdmin`; fix `runAgent` type cast (no `Promise<unknown>`)
- [ ] 3.6 Update `src/lib/agent/orchestrator.ts`: replace bare `catch {}` with `logError` (5 sites)

## 4. UI form ownership (Q-02)

- [ ] 4.1 Convert `src/app/(main)/marketplace/new/page.tsx` to server action; throw if no auth user
- [ ] 4.2 Convert `src/app/(main)/marketplace/[id]/quote/page.tsx` similarly
- [ ] 4.3 Convert `src/app/(main)/community/new/page.tsx` similarly
- [ ] 4.4 Search repo for any remaining `"demo-user"` / `"demo-bidder"` literal; replace with throw or requireUser

## 5. Data portability HMAC (Q-06)

- [ ] 5.1 Update `src/app/api/v1/me/export/route.ts`: replace `|| "dev-secret"` with `requireEnv("SUPABASE_SERVICE_ROLE_KEY")`
- [ ] 5.2 Update `src/app/api/v1/me/import/route.ts` similarly
- [ ] 5.3 Update `.env.example` to mark `SUPABASE_SERVICE_ROLE_KEY` and `OPC_FINGERPRINT_SALT` as required in prod
- [ ] 5.4 Update `src/lib/supabase/fingerprint.ts`: replace `|| "opc-default-salt"` with `requireEnv("OPC_FINGERPRINT_SALT")`

## 6. PostgREST safe-query (Q-05)

- [ ] 6.1 Audit + rewrite `src/app/api/v1/community/notes/route.ts:39` to use `ilike("title", pattern)` + escape
- [ ] 6.2 Same for `src/app/api/v1/community/topics/route.ts:19`
- [ ] 6.3 Same for `src/app/api/v1/marketplace/listings/route.ts:48`
- [ ] 6.4 Same for `src/lib/supabase/data-app.ts:81`
- [ ] 6.5 Same for `src/lib/supabase/data-service.ts:441,517`
- [ ] 6.6 Same for `src/mastra/mcp-server.ts:68`
- [ ] 6.7 Add custom ESLint rule `eslint-rules/no-raw-or-template.cjs` forbidding `.or(\`...${var}...\`)`

## 7. Error observability (Q-07)

- [ ] 7.1 Replace bare `catch {}` in `src/app/api/chat-v2/route.ts` (3 sites) with `logError`
- [ ] 7.2 Replace bare `catch {}` in `src/app/api/auth/profile/route.ts:90` with `logError`
- [ ] 7.3 Replace bare `catch {}` in `src/app/chat/chat-client.tsx:102` with `logError`
- [ ] 7.4 Replace bare `catch {}` in `src/app/agents/[id]/page.tsx:29` with `logError`

## 8. Agent registry (Q-03)

- [ ] 8.1 Implement `opc_register_agent(slug, display_name)` RPC with upsert semantics
- [ ] 8.2 Implement `opc_record_agent_run(agent_id, prompt, output, tokens_in, tokens_out, status, error_message)` RPC
- [ ] 8.3 On `/api/agents/[id]/chat` success path: insert into `agent_runs` via service-role
- [ ] 8.4 Update `/agents` page to read from `agents` table instead of static config
- [ ] 8.5 Add `data-testid="agent-card"` and a minimal smoke test in `tests/agent-registry.spec.ts`

## 9. Documentation

- [ ] 9.1 Update `CHANGELOG.md` `[Unreleased]` with hotfix entry listing all 7 P0 fixes
- [ ] 9.2 Update `docs/RUNBOOK.md` (create if absent) with: required env vars, how to seed `agents` table, where to query `audit_log`
- [ ] 9.3 Update `README.md` "Quickstart" to require `pnpm db:reset` after clone

## 10. Verification

- [ ] 10.1 `pnpm lint` and `pnpm tsc --noEmit` pass (new lint rule enforced)
- [ ] 10.2 `pnpm test` passes (new unit tests for `escapeLike`, `requireEnv`)
- [ ] 10.3 Manual: signed-out request to `/api/agents/<id>/chat` → 401
- [ ] 10.4 Manual: signed-in `/marketplace/new` → DB row has `author_id = current user.id`
- [ ] 10.5 Manual: delete `SUPABASE_SERVICE_ROLE_KEY` from `.env.local`, restart server, hit `/api/v1/me/export` → 503
- [ ] 10.6 Manual: another user reads `chat_history` via psql → only sees own rows