# agent-call-envelope (Phase 2)

The canonical request format for invoking any agent over HTTP. Every
call MUST carry an envelope — unsigned calls are deprecated.

## Purpose

Agents execute code on behalf of a caller. To bill, audit, and rate-
limit fairly, the platform needs to know:

- **who** called (user / agent / system),
- **what** they asked (intent + payload),
- **when** (nonce + expiry for replay protection),
- **proof** (Ed25519 signature by the caller's did:key).

The envelope answers all four. After verification, the platform
inserts a row in `agent_call_envelopes` (audit), enqueues the call to
the Mastra runtime, and returns immediately with `{ run_id }`.

## Requirements

### ADDED

- An envelope MUST include the fields: `agent_id`, `caller_kind`,
  `caller_id`, `intent`, `payload`, `nonce`, `expires_at`,
  `envelope_bytes`, `signature`.
- `signature` MUST be verified before any side effect. Rejection MUST
  write a row with `rejected_reason` set; the rejection reason MUST be
  one of: `signature_invalid`, `nonce_replayed`, `expired`, `unknown_caller`,
  `rate_limited`.
- A given `(caller_id, nonce)` MUST appear at most once in
  `agent_call_envelopes`. The unique index enforces this at the DB
  layer.
- Expired envelopes (`expires_at < now()`) MUST be rejected without a
  DB write.
- The `envelope_bytes` MUST be the exact bytes that were signed; the
  server MUST NOT re-serialize before verification.
- The `opc_call_agent` RPC MUST be `SECURITY DEFINER` so it can write
  the audit row regardless of caller RLS; it MUST also rate-limit per
  `(caller_id, agent_id)` (default 60 / minute).

### No-MODIFIED / No-REMOVED

Existing `opc_agent_runs` table is unchanged. The envelope row carries
a FK to it after the call is accepted.

## Out of Scope

- Cross-node envelope attestation (federated signing chain): Phase 4.
- Quorum signing (multi-sig for high-value calls): Phase 6 (compliance).