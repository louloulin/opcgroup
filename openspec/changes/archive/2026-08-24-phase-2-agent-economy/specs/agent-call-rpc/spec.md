## ADDED Requirements

### Requirement: opc_call_agent RPC is the single entry point

All agent invocations MUST go through the `opc_call_agent` SECURITY
DEFINER RPC. No API route MAY bypass it by calling `agent_runs`
inserts directly. The RPC MUST perform, in order:

1. Verify the envelope signature (Ed25519, pgsodium).
2. Replay-protection check on `(agent_id, nonce)`.
3. Rate-limit check (60/min per `agent_id × caller_id`).
4. Insert the audit row into `agent_call_envelopes`.
5. Trigger the underlying agent run and return the `run_id`.

Any failure at steps 1-4 MUST raise `SQLSTATE 28000` and MUST NOT
proceed to step 5.

#### Scenario: All checks pass → run is triggered
- **WHEN** a valid, fresh, under-limit envelope is submitted
- **THEN** the envelope row is inserted
- **AND** `run_id` is returned in the JSON response

#### Scenario: Step 1 fails → no DB writes
- **WHEN** the signature is invalid
- **THEN** the RPC raises SQLSTATE 28000
- **AND** no row is written to `agent_call_envelopes`

### Requirement: Rate limit is enforced in-DB

The rate-limit counter MUST be stored in the database (not
in-memory), so concurrent calls across multiple Next.js workers all
see the same counter. The implementation MAY use a SECURITY DEFINER
helper function `opc_call_agent_ratelimit(agent_id, caller_id,
window_start)` that returns `true` if under limit and `false` if
over.

#### Scenario: Two workers see the same counter
- **WHEN** worker A makes call #60 and worker B makes call #61 at
  the same second
- **THEN** one of them succeeds and the other receives `rate_limited`
- **AND** the database's call count for that `(agent_id, caller_id)`
  window ends at exactly 60

### Requirement: pgsodium dependency is required

The host Supabase project MUST have the `pgsodium` extension enabled.
The migration file MUST include `CREATE EXTENSION IF NOT EXISTS
pgsodium;` and MUST wrap the verify call in an EXCEPTION handler so
that, if the extension is unavailable, the RPC degrades gracefully
(returning a clear `pgsodium_unavailable` error rather than crashing).

#### Scenario: GRACEFUL degrade when pgsodium is missing
- **WHEN** the host database does not have pgsodium enabled
- **THEN** the RPC raises SQLSTATE 28000 with message
  `pgsodium_unavailable`
- **AND** the API route returns HTTP 503 with a structured error
