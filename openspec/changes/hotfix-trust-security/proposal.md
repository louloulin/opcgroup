# Hotfix: Trust & Security (P0 CRITICAL batch)

## Why

The 2026-08-23 full-code audit
(`docs/audit/2026-08-23-full-code-audit.md`) surfaced **7 CRITICAL** defects that
collectively prevent OPC Group from being a trustworthy AI Agent community:

1. **Agent routes are completely unauthenticated** — anyone can trigger
   `/api/agents/[id]/chat` to burn LLM tokens, or call `/api/admin/agent/enable`
   to flip admin flags. No `audit_log` writes happen on agent code paths.
2. **UI forms hardcode `author_id="demo-user"`** — every marketplace /
   community / jobs submission lands on the same anonymous user, polluting the
   DB and breaking reputation, ownership, and audit chains.
3. **No `agents` business table** — Mastra agents live only in Node memory; their
   outputs, reputation, payouts, and signatures are not persisted. "AI Agent
   community" is currently still "AI demo page".
4. **`chat_history` is publicly readable** — RLS is default-allow; any logged-in
   user can `SELECT * FROM chat_history` and read other users' conversations.
5. **PostgREST `.or()` injection surface** — 7 query paths interpolate raw user
   search into `ilike.%${search}%` without escaping `%`/`_`/`,`, enabling
   filter-syntax break and wildcard abuse.
6. **`/api/v1/me/export` HMAC fallback to literal `"dev-secret"`** — if
   `SUPABASE_SERVICE_ROLE_KEY` is unset in prod, anyone reading source can
   forge zip signatures.
7. **Empty `catch {}` swallows errors** in `/api/chat-v2`, `/api/auth/profile`,
   `/agents/[id]`, and `chat-client.tsx` — failures are invisible to operators.

Each of these is a direct, fixable, low-risk change. They do **not** require new
infrastructure or new product surfaces — only tightening existing endpoints and
adding two narrow tables. They are bundled as a single `hotfix-` prefixed change
per RFC-001 "hotfix workflow" rules (no design doc required, single commit
batch, fast archive).

This change does **not** cover Phase 1 (DID bridge) or Phase 2 (agent economy /
reputation), which already have their own dedicated changes
(`did-identity-bridge`, future `agent-economy`). It is strictly a trust-and-
security pre-flight.

## What Changes

- **`requireUser()` / `requireAdmin()`** middleware applied to
  `/api/agents/[id]/*` and `/api/admin/agent/*`.
- **`recordAudit(subject_kind, action, subject_id, metadata)`** helper invoked
  on every privileged mutation (admin enable / agent delegate / chat / community
  authorship).
- **`agents`, `agent_runs`, `agent_reputation`** tables + RLS, replacing the
  implicit in-memory agent registry. RPC `opc_register_agent()`,
  `opc_record_agent_run()`.
- **`chat_history` RLS** — `ENABLE ROW LEVEL SECURITY` + per-user SELECT/INSERT
  policies; service-role bypass for analytics.
- **`escapeLike()`** utility in `src/lib/supabase/escape.ts`; rewrite 7
  `.or(\`...ilike.%${search}%...\`)` call sites to use `ilike("col", pattern)`
  with the sanitised pattern.
- **`requireEnv()`** wrapper in `src/lib/env.ts`; fail-fast `503` if
  `SUPABASE_SERVICE_ROLE_KEY` / `OPC_FINGERPRINT_SALT` is unset at boot.
- **`logError(scope, err)`** helper in `src/lib/observability.ts`; replace
  bare `catch {}` in 7 files with `catch (err) { logError("...", err); ... }`.
- **Server actions** for `marketplace/new`, `marketplace/[id]/quote`,
  `community/new`; throw if no auth user, replace hardcoded `"demo-user"` with
  `user.id`.

## Capabilities

### Modified Capabilities

- `data-portability`: HMAC signing key resolution tightened (no `"dev-secret"`
  fallback). Delta spec at `specs/data-portability/spec.md` under MODIFIED.

### New Capabilities

- `agent-registry`: agents / agent_runs / agent_reputation tables, RPCs, RLS.
  New spec at `specs/agent-registry/spec.md`.
- `audit-log`: append-only `audit_log` with `subject_kind` polymorphism
  (`user` / `agent` / `system`). New spec at `specs/audit-log/spec.md`.
- `chat-history-rls`: row-level security for `chat_history`. New spec at
  `specs/chat-history-rls/spec.md`.
- `safe-query`: `escapeLike()` utility + lint rule forbidding raw `.or()`
  template strings. New spec at `specs/safe-query/spec.md`.
- `env-validation`: `requireEnv()` boot-time enforcement for security-critical
  env vars. New spec at `specs/env-validation/spec.md`.
- `observability`: structured `logError()` helper + Sentry breadcrumb wiring.
  New spec at `specs/observability/spec.md`.

## Impact

- **Affected code**:
  - `src/app/api/agents/[id]/{route,chat/route,delegate/route}.ts`
  - `src/app/api/admin/agent/{enable,retry,run}/route.ts`
  - `src/app/api/v1/me/{export,import}/route.ts`
  - `src/app/api/v1/community/{notes,topics,follow}/route.ts`
  - `src/app/api/v1/marketplace/{listings,orders,quotes}/route.ts`
  - `src/app/api/{chat-v2,auth/profile,crawl,agents/auto-bid}/route.ts`
  - `src/app/agents/[id]/page.tsx`
  - `src/app/(main)/marketplace/new/page.tsx`
  - `src/app/(main)/marketplace/[id]/quote/page.tsx`
  - `src/app/(main)/community/new/page.tsx`
  - `src/app/chat/chat-client.tsx`
  - `src/lib/supabase/{admin.ts, fingerprint.ts, data-service.ts, data-app.ts}`
  - `src/lib/agent/orchestrator.ts` (no behaviour change; only adds log calls)
  - `src/mastra/mcp-server.ts`
- **Affected DB**:
  - new tables: `agents`, `agent_runs`, `agent_reputation`, `audit_log`
  - new policies: `chat_history` SELECT/INSERT
- **Affected env**: `SUPABASE_SERVICE_ROLE_KEY`, `OPC_FINGERPRINT_SALT` now
  required at boot in non-dev environments.
- **Breaking change for local dev**: setting up `.env.local` becomes mandatory
  for new contributors (mitigated by `.env.example` updates and README).