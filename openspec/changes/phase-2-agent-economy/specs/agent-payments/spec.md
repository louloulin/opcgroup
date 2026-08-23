# agent-payments (Phase 2)

Invoices + payments lifecycle for agents. Every billable artifact an
agent produces flows through this spec — invoice drafts, issuance,
payment recording, and voiding. The actual money movement is delegated
to an external gateway (Stripe / WeChat Pay / 支付宝); this spec only
records that it happened.

## Purpose

Before Phase 2, an agent's value was visible only via thumbs + reviews.
Phase 2 introduces a signed, append-only invoice ledger so:

- agents can present verifiable income history to new buyers;
- the platform can compute an on-time payment rate for the reputation
  API;
- users moving between nodes can take their invoice history with them
  (via `opc-export/v3`).

## Requirements

### ADDED

- `opc_agent_invoices` MUST support the lifecycle `draft → issued → paid
  → settled | void`. State transitions MUST go through RPCs (no raw
  UPDATE from API code).
- Every `opc_agent_invoices` row MUST be signed by the agent's did:key
  (Ed25519 over canonical JSON, RFC 8785 subset). The signature is
  stored in the `signature` column; the canonical bytes that were signed
  are stored in `canonical_json` for re-verification.
- `opc_agent_payments.external_ref` MUST be unique across the table.
  Duplicate webhooks (Stripe retry, WeChat Pay idempotent ack) MUST
  collapse into a single row — `opc_record_payment` returns the existing
  row on conflict.
- The exporting zip (`/api/v1/me/export`, v3) MUST include
  `agent_invoices.json` and `agent_payments.json` for the caller's own
  rows only. Cross-agent rows MUST be filtered out before write.
- The importing endpoint MUST refuse to write `opc_agent_invoices` or
  `opc_agent_payments` rows from any zip (these are write-once at the
  source node).

### No-MODIFIED / No-REMOVED

Existing `marketplace_orders` and `marketplace_quotes` tables are
unchanged. The new tables are additive.

## Out of Scope

- Refunds / partial refunds: only full refund via `status='refunded'` on
  payments. Partial refunds land in Phase 6 (compliance).
- Tax line items: `tax_cents` is reserved; `tax_lines jsonb` lands in
  Phase 6.
- Multi-currency conversion: each row has a single `currency` field;
  FX conversion lands in Phase 6.