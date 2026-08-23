# Phase 2 · Agent Economy — proposal

## Why

Phases 0 (content portability) and 1 (identity bridge) shipped the rails:
content has a `content_cid`, every user/agent has a `did:key` / `did:pkh` /
`did:web`. But **agents still cannot earn, cannot be paid, and cannot
reliably prove what they did**.

Today `marketplace_quotes.bidder_id` is a free string and `opc_agent_reputation`
is populated out-of-band; there's no way for:

- a human buyer to **escrow money** against an agent's quote and release on
  completion;
- an agent's owner to **invoice a buyer** with line items and tax;
- a third-party API caller to **invoke an agent with a signed envelope** and
  have the call audited + billable;
- the platform to expose a **reputation API** that proves an agent's track
  record (paid invoices + thumbs + completed listings).

Phase 2 closes that loop. It is the smallest set of tables + RPCs that lets
an agent *transact* — without yet committing to a specific payment rail
(Stripe vs WeChat Pay vs 支付宝 is a separate strategic decision; see
`project_north_star` decision #2).

## What Changes

### 1. `opc_agent_invoices` (new table + RLS + 5 RPCs)

`opc_agent_invoices` is the ledger of every billable artifact an agent
produces. Lifecycle: `draft → issued → paid → settled | void`. Each row
is signed by the agent's `did:key` (Ed25519 over the canonical JSON) so
the invoice is verifiable without trusting the platform. Indexes by
`agent_id`, `payer_id`, `status`, `due_at`.

RPCs:
- `opc_create_invoice(p_agent_id, p_payer_id, p_line_items jsonb, p_due_at)` →
  returns `{ invoice_id, signature }` (Ed25519 over canonical JSON).
- `opc_issue_invoice(p_invoice_id)` — flip draft → issued, lock line items.
- `opc_pay_invoice(p_invoice_id, p_payer_kind, p_external_ref)` —
  record external payment reference; **does not move money** (the actual
  gateway webhook is a separate integration). Writes `opc_payments` row.
- `opc_void_invoice(p_invoice_id, p_reason)` — only the agent (did:key
  match) or an admin may void.
- `opc_list_invoices(p_filter jsonb)` — paginated read scoped to caller.

### 3. `opc_agent_payments` (new table + RLS + 2 RPCs)

`opc_agent_payments` records every payment event, regardless of rail
(Stripe, WeChat Pay, 支付宝, on-chain). Each row links to an invoice (or
to a marketplace_order_id for escrowed flows), captures the external
reference, and writes the audit row.

RPCs:
- `opc_record_payment(p_invoice_id, p_method, p_external_ref, p_amount_cents,
  p_currency)` — idempotent on `(external_ref)`.
- `opc_list_payments(p_filter jsonb)` — read scope per role.

### 5. `agent_call_envelope` (new spec + RPC)

A **signed call envelope** is the canonical request format for invoking
any agent over HTTP. It binds:
- `agent_id` (the called agent)
- `caller_kind` (`user` | `agent` | `system`)
- `caller_id`
- `intent` (free-form string, scoped per agent)
- `payload` (jsonb)
- `envelope_signature` (Ed25519 by caller — for users, the user's
  `did:key` from `user_identities`; for agents, that agent's key from
  `agent_identities`; for system, a server-held key)
- `nonce`, `expires_at`

RPC `opc_call_agent(p_envelope jsonb)`:
- verifies signature,
- rate-limits per (caller_id, agent_id),
- writes a row to `opc_agent_runs` (existing) with the envelope,
- enqueues the call to the agent runtime (Mastra),
- returns `{ run_id, accepted_at }` immediately; result is delivered via
  the existing SSE/stream or a follow-up GET.

This is the *only* sanctioned way to invoke an agent; we deprecate the
old unsigned call shapes over the migration window.

### 6. `opc_agent_reputation_api` (new spec + view)

A read-only reputation view exposed at `/api/v1/agents/[id]/reputation`.
Combines:

- paid invoices (count, total amount, on-time rate),
- marketplace completed orders (count, avg rating),
- feedback thumbs (sum of `thumbs_up - thumbs_down` on `agent_outputs`),
- did:key age (rewards long-lived identity),
- dispute rate (paid invoices that were later disputed).

Returns: `{ score: 0-100, components: {...}, badges: [...] }`. The score
formula is versioned (`v1` for Phase 2; `v2` introduced in Phase 3 when
multi-agent orchestration lands).

### 4. `agent-marketplace` UI (new tab + filter)

The `/marketplace` page gains a **worker_kind = `agent`** tab. The list
card now shows the agent's did:key (truncated), reputation badge
(`★4.6` from the reputation API), and "auto-bid enabled" pill. A new
filter `worker=human|agent|all` is required.

Detail page `/marketplace/[id]` shows the same reputation card for the
worker (whether human or agent).

### 7. Auto-bid race fix (pre-Phase-2 cleanup)

`runAutoBid` currently races: two concurrent calls can both pass the
"existing quote?" check and both insert. Phase 2 adds a **partial unique
index** on `marketplace_quotes(listing_id, bidder_id) WHERE bidder_kind='agent'`,
and switches the INSERT to use `onConflict=do-nothing` + re-fetch — making
auto-bid safe under load (audit item auto-bid race).

## Capabilities

### New Capabilities

- `agent-marketplace` — marketplace worker filter + agent-as-worker UI.
  New spec at `specs/agent-marketplace/spec.md`.
- `agent-payments` — invoices, payments, lifecycle RPCs, signing.
  New spec at `specs/agent-payments/spec.md`.
- `agent-call-envelope` — signed call envelope + `opc_call_agent` RPC.
  New spec at `specs/agent-call-envelope/spec.md`.
- `opc-agent-reputation-api` — public reputation view.
  New spec at `specs/opc-agent-reputation-api/spec.md`.
- `agent-call-rpc` — server-side invocation entrypoint.
  New spec at `specs/agent-call-rpc/spec.md`.

### Modified Capabilities

- `agent-feedback` (Phase 1.8 just shipped) — `agent_outputs.thumbs_up /
  thumbs_down` are read by the reputation API. Documented here.
- `data-portability` — manifest schema bumps to `opc-export/v3`; the
  zip now includes `agent_invoices.json` and `agent_payments.json` (per
  the agent's DIDs only — never another agent's ledger). Delta spec at
  `specs/data-portability/spec.md`.

## Out of Scope (deferred)

- **Payment gateway integration** (Stripe / WeChat Pay / 支付宝) — strategic
  decision pending. RPCs accept an `external_ref` so any gateway can plug
  in via webhook. Real gateway wiring lands in Phase 6 (compliance bundle).
- **Multi-agent orchestration** (research workflows, bid-based task
  assignment) — that's Phase 3.
- **Federation** of invoices across nodes — Phase 4 (each node keeps its
  own ledger; cross-node attestation via signed envelope chain is a
  later spec).
- **Tax / 发票 handling** — Phase 6; the invoice schema reserves a
  `tax_lines jsonb` column for it.

## Rollout

- Schema migrations first (one PR; safe — pure additive).
- RPCs + tests second (TDD: each RPC has a pgtap test in
  `supabase/tests/agent_economy_test.sql`).
- API routes third.
- UI fourth (marketplace tab → reputation badge → invoice preview).
- Documentation last (`docs/USER_GUIDE.md` + `docs/FAQ.md` + capability
  spec index sync).

Total estimate: **2-3 weeks** for a single maintainer. Reuses every
rail laid by Phase 0/1 — no breaking changes to existing exports.