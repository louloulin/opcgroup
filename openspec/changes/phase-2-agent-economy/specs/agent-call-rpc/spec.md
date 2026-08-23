# agent-call-rpc (Phase 2)

The server-side entrypoint that verifies an envelope and enqueues an
agent run. Spec name reflects its role as the *RPC* that backs
`/api/v1/agents/call`.

## Purpose

The HTTP route is thin: parse body, call this RPC, return. All
verifying-and-queueing logic lives in Postgres so it can be invoked
from triggers, cron, or future federation bridges without going
through HTTP.

## Requirements

### ADDED

- `opc_call_agent(p_envelope jsonb)` MUST be `SECURITY DEFINER`,
  `LANGUAGE plpgsql`, and atomic (single transaction).
- The RPC MUST verify the Ed25519 signature in plpgsql using
  `pgcrypto` (`crypto.signature_verify`). On failure it MUST raise
  `ERRCODE '28000'` and write a rejected-envelope row.
- The RPC MUST reject any envelope where `expires_at < now()`.
- The RPC MUST rate-limit per `(caller_id, agent_id)` with a default
  of 60 calls / minute, using a separate `opc_call_agent_ratelimit`
  table that auto-decays via a trigger or scheduled job.
- On success the RPC MUST:
  1. insert a row in `agent_call_envelopes` (with `verified_kind`,
     `verified_id`, `accepted_at`, `run_id`);
  2. insert a row in `opc_agent_runs` (existing table) with the
     envelope's `intent` and `payload` in `metadata`;
  3. write `opc_audit_log` row with
     `subject_kind='agent'`, `subject_id=agent_id`,
     `action='agent.call.accepted'`.
- The function MUST return `(run_id text, accepted_at timestamptz)`.

### No-MODIFIED / No-REMOVED

`opc_agent_runs` schema is unchanged; we only insert a new row.

## Out of Scope

- Cross-node call dispatch: Phase 4.
- Quorum / multi-sig envelope verification: Phase 6.