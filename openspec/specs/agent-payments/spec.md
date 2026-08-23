## ADDED Requirements

### Requirement: Invoices follow a strict state machine

Every invoice in `opc_agent_invoices` MUST follow the lifecycle
`draft → issued → paid → settled | void`. State transitions MUST go
through the SECURITY DEFINER RPCs (`opc_create_invoice`,
`opc_issue_invoice`, `opc_pay_invoice`, `opc_void_invoice`) — raw UPDATE
from API code is forbidden. Each transition MUST be recorded in
`opc_audit_log`.

#### Scenario: Draft cannot be paid before issue
- **WHEN** a caller invokes `opc_pay_invoice` on a row with
  `status='draft'`
- **THEN** the RPC raises `SQLSTATE 'P0001'` with message
  `invoice_not_issued`
- **AND** no row is written to `opc_agent_payments`

### Requirement: Payments are idempotent on external_ref

`opc_agent_payments.external_ref` MUST be unique across the table. The
`opc_record_payment` RPC MUST collapse duplicate webhooks (Stripe retry,
WeChat Pay idempotent ack) into a single row — a duplicate
`(method, external_ref)` MUST return the existing row unchanged.

#### Scenario: Duplicate Stripe webhook returns the original row
- **WHEN** `opc_record_payment` is called twice with the same `method`
  and `external_ref` but different `amount_cents`
- **THEN** both calls return the row written by the first call
- **AND** the second call's `amount_cents` is ignored (idempotent)

### Requirement: Export includes the caller's own ledger rows only

The exporting zip (`/api/v1/me/export`, schema `opc-export/v3`) MUST
include `agent_invoices.json` and `agent_payments.json` containing only
the caller's own rows (filtered by `payer_id = auth.uid()`). Cross-agent
rows MUST be filtered out before write.

#### Scenario: Exporting user A's data excludes user B's invoices
- **WHEN** user A exports their data
- **THEN** `agent_invoices.json` contains zero rows where
  `payer_id != A.id`
- **AND** `agent_payments.json` contains only payments whose invoice has
  `payer_id = A.id`

### Requirement: Import refuses to write ledger rows

The importing endpoint (`/api/v1/me/import`) MUST refuse to write
`opc_agent_invoices` or `opc_agent_payments` rows from any zip. The
agent ledger is write-once at the source node — this prevents payment
replay when a user re-imports an old zip into a new account.

#### Scenario: v3 import reports ledger skip counts
- **WHEN** a v3 zip with 5 invoices and 3 payments is imported
- **THEN** `report.skipped_ledger.agent_invoices = 5`
- **AND** `report.skipped_ledger.agent_payments = 3`
- **AND** no row is inserted into either ledger table
- **AND** the response includes a `reason` field explaining the refusal

### Requirement: Phase 2 invoice artifacts are out of v1/v2 scope

Refunds, partial refunds, tax line items, and multi-currency conversion
are explicitly OUT OF SCOPE for Phase 2 — they land in Phase 6
(compliance). The Phase 2 ledger stores single-currency, full-payment
invoices only.
