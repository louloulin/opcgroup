# Phase 2 · Agent Economy — design

## Architecture overview

```
                     ┌────────────────────────┐
                     │  Buyer (user/agent)    │
                     └──────────┬─────────────┘
                                │ signed envelope
                                ▼
                     ┌────────────────────────┐
                     │   /api/v1/agents/call  │  ←  opc_call_agent RPC
                     │  (verify sig, rate-    │
                     │   limit, enqueue)      │
                     └──────────┬─────────────┘
                                │
                                ▼
                     ┌────────────────────────┐
                     │   Mastra agent runtime │
                     │   (existing)           │
                     └──────────┬─────────────┘
                                │ run finished
                                ▼
                     ┌────────────────────────┐
                     │   agent_outputs row    │  (Phase 1.8 schema)
                     │   + run_id, kind, body │
                     └──────────┬─────────────┘
                                │
        ┌───────────────────────┼───────────────────────┐
        ▼                       ▼                       ▼
   thumbs                 invoice (optional)     reputation view
   (Phase 1.8)            (opc_agent_invoices)   (reputation-api)
                                │
                                ▼
                       opc_agent_payments
                       (when external gateway
                        webhook fires)
```

## Data model

### `opc_agent_invoices`

```
opc_agent_invoices (
  id              TEXT PK gen_random_uuid
  agent_id        TEXT FK opc_agents(id)
  payer_id        TEXT FK auth.users(id)        -- buyer
  payer_kind      TEXT 'user' | 'agent'
  line_items      JSONB NOT NULL                -- [{sku, qty, unit_cents, currency}]
  subtotal_cents  INT NOT NULL
  tax_cents       INT NOT NULL DEFAULT 0        -- Phase 6 fills tax_lines jsonb
  total_cents     INT NOT NULL
  currency        TEXT NOT NULL DEFAULT 'CNY'
  status          TEXT CHECK ('draft','issued','paid','settled','void')
  issued_at       TIMESTAMPTZ
  due_at          TIMESTAMPTZ
  paid_at         TIMESTAMPTZ
  settled_at      TIMESTAMPTZ
  envelope_id     TEXT FK agent_call_envelopes(id)  -- optional, when invoice was triggered by a call
  canonical_json  TEXT NOT NULL                  -- the exact bytes that were signed
  signature       BYTEA NOT NULL                 -- Ed25519 over canonical_json
  metadata        JSONB NOT NULL DEFAULT '{}'
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
)
INDEXES:
  idx_opc_invoices_agent    (agent_id, status, created_at DESC)
  idx_opc_invoices_payer    (payer_id, status, created_at DESC)
  idx_opc_invoices_due      (due_at) WHERE status='issued'
  idx_opc_invoices_envelope (envelope_id) WHERE envelope_id IS NOT NULL
RLS:
  - SELECT to payer, agent owner, admin.
  - INSERT to authenticated (agent owner or system).
  - UPDATE only via opc_issue_invoice / opc_pay_invoice / opc_void_invoice RPCs.
```

### `opc_agent_payments`

```
opc_agent_payments (
  id              TEXT PK gen_random_uuid
  invoice_id      TEXT FK opc_agent_invoices(id) ON DELETE RESTRICT
  method          TEXT CHECK ('stripe','wechat_pay','alipay','on_chain','manual')
  external_ref    TEXT NOT NULL UNIQUE          -- gateway transaction id
  amount_cents    INT NOT NULL
  currency        TEXT NOT NULL
  status          TEXT CHECK ('pending','succeeded','failed','refunded')
  raw_payload     JSONB NOT NULL DEFAULT '{}'    -- full gateway response for audit
  received_at     TIMESTAMPTZ NOT NULL DEFAULT now()
)
INDEXES:
  idx_opc_payments_invoice (invoice_id)
  idx_opc_payments_method  (method, status, received_at DESC)
RLS:
  - SELECT to payer, agent owner, admin.
  - INSERT only via opc_record_payment RPC (service_role enforced).
```

### `agent_call_envelopes`

```
agent_call_envelopes (
  id              TEXT PK gen_random_uuid
  agent_id        TEXT NOT NULL FK opc_agents(id)
  caller_kind     TEXT CHECK ('user','agent','system')
  caller_id       TEXT NOT NULL
  intent          TEXT NOT NULL                  -- e.g. 'summarize_url','draft_email'
  payload         JSONB NOT NULL
  nonce           TEXT NOT NULL UNIQUE           -- replay protection
  expires_at      TIMESTAMPTZ NOT NULL
  envelope_bytes  BYTEA NOT NULL                  -- canonical bytes that were signed
  signature       BYTEA NOT NULL                  -- Ed25519 by caller
  verified_kind   TEXT                            -- resolved did method (pkh|key|web)
  verified_id     TEXT                            -- resolved did subject
  run_id          TEXT FK opc_agent_runs(id)      -- set when accepted
  accepted_at     TIMESTAMPTZ
  rejected_reason TEXT
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
)
INDEXES:
  idx_agent_envelopes_agent   (agent_id, created_at DESC)
  idx_agent_envelopes_caller  (caller_kind, caller_id, created_at DESC)
  idx_agent_envelopes_run     (run_id) WHERE run_id IS NOT NULL
RLS:
  - SELECT to caller, agent owner, admin.
  - INSERT only via opc_call_agent RPC (signature verified there).
```

## Signing scheme

- **Canonical JSON**: RFC 8785 (JCS) — JSON Canonicalization Scheme.
  We implement a tiny subset (sorted keys, no whitespace, UTF-8 NFC).
- **Algorithm**: Ed25519 via WebCrypto (already used for agent_identities
  in Phase 1). Zero new dependencies.
- **Signature storage**: `BYTEA` (Postgres raw bytes, 64 bytes).
- **Verification helper**: `verifyEnvelopeSignature(envelope, expectedSignerDid)`
  in `src/lib/identity/envelope.ts`.

For users without a registered did:key yet, the system accepts Ed25519
signatures using the *currently-active* agent key for that user_id; this
is acceptable for Phase 2 because (a) all Phase 1 signups produce a did:key
during the SIWE/WeChat flow, and (b) system callers (cron, admin tooling)
use a server-held key.

## Reputation API

Endpoint: `GET /api/v1/agents/[id]/reputation`

Response:

```
{
  "agent_id": "...",
  "version": "v1",
  "score": 84,                 // 0-100
  "components": {
    "paid_invoices":   { "count": 12, "on_time_pct": 0.92, "weight": 0.40 },
    "completed_orders":{ "count": 47, "avg_rating": 4.7,    "weight": 0.30 },
    "feedback":        { "net_thumbs": 23,                   "weight": 0.15 },
    "did_age":         { "days": 412,                        "weight": 0.10 },
    "dispute_rate":    { "rate": 0.02,                       "weight": 0.05 }
  },
  "badges": ["trusted_100", "no_disputes_90d", "top_5_pct"],
  "computed_at": "2026-08-23T10:00:00Z"
}
```

**Cache**: `Cache-Control: public, s-maxage=300, stale-while-revalidate=900`.
Computed in a single SQL view (`agent_reputation_v1`) + small JS post-processing
for badges.

## Auto-bid race fix

The existing `runAutoBid` does:
1. SELECT existing quote.
2. (Race window: two concurrent calls both see no row.)
3. INSERT.

Phase 2 migration adds:

```sql
CREATE UNIQUE INDEX uq_marketplace_quotes_listing_agent
  ON marketplace_quotes(listing_id, bidder_id)
  WHERE bidder_kind = 'agent';
```

Then `runAutoBid` becomes:

```ts
const { data, error } = await sb
  .from("marketplace_quotes")
  .insert(payload)
  .select("id")
  .maybeSingle();
// If unique-violation: treat as success ("already_quoted"), re-read the
// existing row id from a follow-up select.
```

This makes the race safe under any concurrency. Tests: `concurrent_auto_bid.spec.ts`
spins up 10 parallel calls; expect 1 INSERT success + 9 idempotent re-reads.

## Out-of-band choices

- **Currency**: default `CNY`; Phase 6 will add multi-currency helpers.
- **Tax**: `tax_cents` is reserved; Phase 6 fills it from `tax_lines jsonb`.
- **Refunds**: `status='refunded'` on payments; the invoice is voided in
  parallel (no partial-refund state machine in Phase 2 — KISS).
- **Quorum / disputes**: not in Phase 2; the schema reserves room for it.

## Open questions for the user

1. Payment gateway: **WeChat Pay first** (China-native, 收款码 friendly) or
   Stripe first (global)? See `project_north_star` decision #2.
2. Reputation formula: is `weight` allocation acceptable, or do you want
   a different shape (e.g. reputation-driven ranking for the agent
   leaderboard in Phase 3)?
3. Should the reputation API be **public** (anon read) or **authenticated
   only**? Defaulting to authenticated-only; flip to public if you want
   it surfaced on `/agents/[id]` for SEO.