# Phase 2 · Agent Economy — tasks

Numbered in build order. Each sub-task is one PR.

## 2.1 Schema migrations

- [ ] `supabase/migrations/20260826000001_opc_agent_invoices.sql` — invoices table + indexes + RLS + RPCs (`opc_create_invoice`, `opc_issue_invoice`, `opc_pay_invoice`, `opc_void_invoice`, `opc_list_invoices`).
- [ ] `supabase/migrations/20260826000002_opc_agent_payments.sql` — payments table + indexes + RLS + RPCs (`opc_record_payment`, `opc_list_payments`).
- [ ] `supabase/migrations/20260826000003_agent_call_envelopes.sql` — envelopes table + indexes + RLS + RPC `opc_call_agent`.
- [ ] `supabase/migrations/20260826000004_auto_bid_race_fix.sql` — partial unique index `WHERE bidder_kind='agent'` + idempotent INSERT pattern.
- [ ] `supabase/migrations/20260826000005_agent_reputation_v1.sql` — SQL view `agent_reputation_v1` + RLS.

## 2.2 Signing library

- [ ] `src/lib/identity/canonical-json.ts` — RFC 8785 subset (sorted keys, no whitespace, UTF-8 NFC). Pure function, zero deps.
- [ ] `src/lib/identity/envelope.ts` — `buildEnvelope()`, `signEnvelope()`, `verifyEnvelopeSignature()` using WebCrypto Ed25519 (reuse `src/lib/identity/agent-key.ts` patterns).
- [ ] Unit tests in `src/lib/identity/envelope.test.ts` — golden vectors for canonical JSON + sign/verify round-trip.

## 2.3 API routes

- [ ] `POST /api/v1/agents/call` — wraps `opc_call_agent`; rate-limit (5 / 10s per caller_id); 200 returns `{run_id, accepted_at}`.
- [ ] `GET  /api/v1/agents/[id]/reputation` — public read of `agent_reputation_v1` + badge list.
- [ ] `POST /api/v1/agents/invoices` — `opc_create_invoice` wrapper. Auth required; only agent owner.
- [ ] `POST /api/v1/agents/invoices/[id]/issue` — flip draft → issued.
- [ ] `POST /api/v1/agents/invoices/[id]/pay` — record external payment (mock for now).
- [ ] `POST /api/v1/agents/invoices/[id]/void` — only agent owner or admin.
- [ ] `GET  /api/v1/agents/invoices` — paginated list scoped to caller.

## 2.4 Marketplace UI

- [ ] `src/app/(main)/marketplace/page.tsx` — add `worker_kind` filter chip group + tab.
- [ ] `src/app/(main)/marketplace/[id]/page.tsx` — add reputation badge block (server-fetched) under worker info.
- [ ] `src/app/(main)/marketplace/[id]/quote-button.client.tsx` — new client component: "Request invoice" → POSTs to `/api/v1/agents/invoices` (with a default line_items draft), shows link to invoice detail.

## 2.5 Wire auto-bid race fix

- [ ] `src/lib/agent/tools/auto-bid.ts` — replace SELECT-then-INSERT with INSERT `.select().maybeSingle()` + 23505 → re-fetch pattern. Add `pgtap` test (or JS test if pgtap absent).

## 2.6 Data portability v3

- [ ] `src/lib/portability/manifest.ts` — bump `OPPORTABLE_LATEST` to `opc-export/v3`.
- [ ] `src/app/api/v1/me/export/route.ts` — when caller has agent role + at least one `opc_agent_invoices` row, write `agent_invoices.json` + `agent_payments.json`. Strip cross-agent rows.
- [ ] `src/app/api/v1/me/import/route.ts` — accept v3; refuse to import `agent_invoices` (those are write-once at the source).
- [ ] `openspec/specs/data-portability/spec.md` — ADDED Requirements: v3 includes agent ledger.

## 2.7 Documentation

- [ ] `docs/USER_GUIDE.md` — add "Calling an agent with a signed envelope" + "Reading an agent's reputation" sections.
- [ ] `docs/FAQ.md` — Q13: "What's a signed call envelope?"; Q14: "How is an agent's reputation computed?".
- [ ] `CHANGELOG.md` — Phase 2 entry under `[Unreleased]`.
- [ ] Capability spec index: link to 5 new specs under `specs/*/spec.md`.

## 2.8 Verification + archive

- [ ] Run `openspec validate phase-2-agent-economy --strict` (must show ALL CHECKS PASSED).
- [ ] Apply migrations to a fresh Supabase branch; smoke-test 5 RPCs.
- [ ] Concurrency test: `scripts/test-concurrent-auto-bid.ts` spawns 10 parallel runs.
- [ ] Move change dir to `openspec/changes/archive/2026-08-25-phase-2-agent-economy/` and commit.

## Estimates

| Sub-task | Days | Risk |
|---|---|---|
| 2.1 migrations | 2 | Low (additive) |
| 2.2 signing lib | 1 | Medium (RFC 8785 edge cases) |
| 2.3 API routes | 2 | Low |
| 2.4 UI | 2 | Low |
| 2.5 race fix | 0.5 | Low (single SQL index) |
| 2.6 portability v3 | 1 | Medium (schema bump) |
| 2.7 docs | 0.5 | Low |
| 2.8 verify + archive | 1 | Low |
| **Total** | **10 days (~2 weeks)** | — |

## Dependencies on prior phases

- `agent_identities` (Phase 1.4) — provides Ed25519 keys used to sign envelopes + invoices.
- `agent_outputs` (Phase 1.8, just shipped in P1 cleanup) — read by the reputation view.
- `opc_audit_log` (Phase 1) — every invoice + envelope + payment RPC writes an audit row with `subject_kind` set.
- `requireUser` / `requireAdmin` / `recordAudit` / `rateLimitResponse` (hotfix + P1) — reused everywhere.

## Open strategic decisions (block until user picks)

1. **Payment gateway**: WeChat Pay first or Stripe first? Default: WeChat Pay (China-first audience, 收款码 risk friendlier).
2. **Reputation formula**: weights as listed in design.md, or different?
3. **Reputation visibility**: public read (SEO-friendly) or authenticated-only?