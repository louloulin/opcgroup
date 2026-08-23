# Design: Hotfix Trust & Security

> Status: locked in for Phase 1 hotfix. No brainstorming variants — each fix
> has exactly one obvious shape (the audit pinpointed concrete file:line).

## 1. Architectural decisions

| # | Decision | Rationale |
|---|---|---|
| D1 | All privileged APIs route through a single `requireUser(req)` / `requireAdmin(req)` helper in `src/lib/auth/guard.ts` returning `{ user }` or a 401/403 `NextResponse`. | Centralises the auth path; lets us add rate-limit / audit hooks in one place. |
| D2 | `audit_log` table is the canonical append-only trail; `recordAudit()` is a thin helper. Subject_kind polymorphism lets the same table cover user/agent/system actors. | Avoids per-domain audit tables; one query answers "what did agent X do?". |
| D3 | `agents` / `agent_runs` / `agent_reputation` are 3 narrow tables (not one wide blob) — same pattern as Supabase Auth's split between `auth.users` and `auth.identities`. | Easier RLS, easier indexing, easier retention. |
| D4 | `escapeLike()` is a tiny pure function; the `safe-query` lint rule (custom ESLint rule in `eslint-rules/no-raw-or-template.cjs`) forbids `.or(\`...\${var}...\`)`. | Belt + suspenders: even if a future dev forgets to call `escapeLike`, lint blocks the dangerous shape. |
| D5 | `requireEnv()` is called once at boot in `src/lib/env.ts` and exported as typed constants (`env.SUPABASE_SERVICE_ROLE_KEY` etc.). Boot fails fast in production; in `NODE_ENV=development` it warns and falls back to dev defaults. | Prevents silent prod misconfig. |
| D6 | `logError()` is a thin wrapper around `console.error` that prefixes `[scope]` and pushes a Sentry breadcrumb when `SENTRY_DSN` is set. No new logging framework. | The audit found `console.error` was already used everywhere; we just standardise it. |
| D7 | UI form fixes use React Server Actions (Next 16) rather than client-side `fetch`. Server actions read `auth.getUser()` server-side and throw if missing. | No client round-trip, no missed-auth window. |
| D8 | The `agents` table is intentionally minimal in v1 (no DID binding, no payouts). Full reputation + payout belongs to Phase 2 (`agent-economy`). The hotfix just persists what already exists in memory. | Keeps hotfix scope tight; unblocks Phase 2 by giving it a place to land. |

## 2. Data model

### `agents`
```sql
create table public.agents (
  id              uuid primary key default gen_random_uuid(),
  slug            text unique not null,                -- e.g. 'radar-scout'
  display_name    text not null,
  owner_user_id   uuid references auth.users(id),      -- nullable for system agents
  capabilities    text[] not null default '{}',
  status          text not null default 'active' check (status in ('active','disabled')),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index on public.agents (status);
create index on public.agents (owner_user_id);
alter table public.agents enable row level security;
create policy "anyone reads active" on public.agents for select using (status = 'active');
create policy "owner writes" on public.agents for all
  using (owner_user_id = auth.uid()) with check (owner_user_id = auth.uid());
-- admin write bypass via service-role
```

### `agent_runs`
```sql
create table public.agent_runs (
  id              uuid primary key default gen_random_uuid(),
  agent_id        uuid not null references public.agents(id),
  trigger_user_id uuid references auth.users(id),       -- nullable for cron / system
  prompt          text,
  output          text,
  tokens_in       integer,
  tokens_out      integer,
  status          text not null check (status in ('running','ok','error','timeout')),
  error_message   text,
  started_at      timestamptz not null default now(),
  finished_at     timestamptz,
  duration_ms     integer generated always as
                  (extract(epoch from (finished_at - started_at)) * 1000) stored
);
create index on public.agent_runs (agent_id, started_at desc);
create index on public.agent_runs (trigger_user_id);
alter table public.agent_runs enable row level security;
create policy "owner reads" on public.agent_runs for select
  using (trigger_user_id = auth.uid());
create policy "anyone reads ok runs of active agents" on public.agent_runs for select
  using (status = 'ok' and exists (select 1 from public.agents a where a.id = agent_id and a.status = 'active'));
```

### `agent_reputation`
```sql
create table public.agent_reputation (
  agent_id        uuid primary key references public.agents(id),
  completed_runs  integer not null default 0,
  failed_runs     integer not null default 0,
  thumbs_up       integer not null default 0,
  thumbs_down     integer not null default 0,
  last_30d_runs   integer not null default 0,
  score           numeric(4,2) generated always as
                  (case when (thumbs_up + thumbs_down) = 0 then null
                        else round((thumbs_up::numeric / (thumbs_up + thumbs_down)) * 5, 2)
                  end) stored,
  updated_at      timestamptz not null default now()
);
alter table public.agent_reputation enable row level security;
create policy "anyone reads" on public.agent_reputation for select using (true);
```

### `audit_log`
```sql
create table public.audit_log (
  id              bigserial primary key,
  occurred_at     timestamptz not null default now(),
  subject_kind    text not null check (subject_kind in ('user','agent','system')),
  subject_id      text not null,                         -- uuid-as-text or agent slug
  action          text not null,                         -- 'agent.chat' / 'marketplace.create' etc.
  target_kind     text,
  target_id       text,
  metadata        jsonb not null default '{}'::jsonb,
  ip              inet,
  user_agent      text
);
create index on public.audit_log (occurred_at desc);
create index on public.audit_log (subject_kind, subject_id, occurred_at desc);
alter table public.audit_log enable row level security;
-- no policy: only service-role reads; no end-user SELECT.
```

### `chat_history` RLS
```sql
alter table public.chat_history enable row level security;
create policy "owner reads" on public.chat_history for select
  using (user_id = auth.uid());
create policy "owner writes" on public.chat_history for insert
  with check (user_id = auth.uid());
```

## 3. Module structure

```
src/lib/
  auth/
    guard.ts            # requireUser / requireAdmin
  observability/
    log.ts              # logError(scope, err, ctx?)
  env.ts                # requireEnv + typed accessors
  supabase/
    escape.ts           # escapeLike
  audit/
    record.ts           # recordAudit(...)

src/app/api/
  agents/[id]/route.ts          # +auth +audit
  agents/[id]/chat/route.ts     # +auth +audit +agent_runs insert
  agents/[id]/delegate/route.ts # +auth +audit
  admin/agent/enable/route.ts   # +admin-only
  v1/me/export/route.ts         # requireEnv(SUPABASE_SERVICE_ROLE_KEY)
  v1/me/import/route.ts         # requireEnv(SUPABASE_SERVICE_ROLE_KEY)
  v1/community/notes/route.ts   # escapeLike
  v1/community/topics/route.ts  # escapeLike
  v1/marketplace/listings/route.ts # escapeLike
```

## 4. Migration order (newest last, depends-first)

1. `20260824000001_chat_history_rls.sql` — enables RLS + owner policies
2. `20260824000002_audit_log.sql` — audit_log table
3. `20260824000003_agent_tables.sql` — agents / agent_runs / agent_reputation + RLS
4. (RPCs baked into #3 via `create or replace function`)

## 5. Migration strategy

- All migrations are **idempotent** (`create ... if not exists`, `drop policy if exists`)
- **Backfill**: `agents` table is empty on deploy; agents are re-registered lazily
  on next access via `opc_register_agent(slug, display_name)` RPC that does
  `insert ... on conflict do nothing`. No historical runs backfilled (those are
  ephemeral).
- **`chat_history` RLS** is the only schema change that affects production reads.
  Risk: if any existing analytics query hits `chat_history` without
  service-role, it will return 0 rows post-deploy. Mitigation: any pre-existing
  admin/analytics code already goes through `getAdminClient()` (service-role),
  so no caller is broken.

## 6. Test plan

- Unit: `escapeLike("50%_off,now")` → `"50\%\_off\,now"`
- Unit: `requireEnv("MISSING")` in prod throws; in dev warns
- Integration: `pnpm test` new `tests/audit.spec.ts` and `tests/auth-guard.spec.ts`
- E2E (Playwright, optional follow-up): signed-out `/agents/[id]/chat` returns
  401; signed-in `/marketplace/new` writes `author_id = current user`

## 7. Rollout / rollback

- Forward-compatible: all changes either ADD RLS (more restrictive) or ADD tables
  (no breakage).
- Rollback = drop new tables / drop policies. No data loss because new tables
  are empty pre-deploy.
- Feature flag: none — these are correctness fixes, not toggles.

## 8. Out of scope (deferred)

- Phase 1 DID bridge (`did-identity-bridge` change)
- Phase 2 agent economy / reputation algorithm / payouts
- Rate limiting middleware (P1 HIGH; future change)
- Zod schema validation across all routes (P1 HIGH; future change)
- Crawl / orchestrator god-file refactor (P1 HIGH; future change)