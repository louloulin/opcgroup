## ADDED Requirements

### Requirement: Callers construct canonical envelopes

A caller invoking an agent MUST construct a JSON envelope with the
fields `(v, agent_id, caller_kind, caller_id, intent, payload, nonce,
expires_at)`. The envelope MUST be serialized to bytes using an
RFC 8785 (JCS) subset implementation — sorted keys, no whitespace,
UTF-8, and rejection of NaN/Infinity/BigInt/undefined. The byte
representation is what gets signed.

#### Scenario: Key order does not change the canonical bytes
- **WHEN** two envelopes differ only in key insertion order
- **THEN** `canonicalJsonBytes()` produces identical `Uint8Array`
- **AND** signatures over either order verify against either canonical
  byte string

#### Scenario: NaN in payload is rejected
- **WHEN** `canonicalJsonStringify()` is called with a payload
  containing `Number.NaN`
- **THEN** the function throws `TypeError` and the caller MUST NOT
  send the envelope

### Requirement: Nonce is unique per call

`envelope.nonce` MUST be a freshly-generated 24-char base64url string
(18 bytes of entropy after base64 padding removal). The RPC
`opc_call_agent` MUST reject any envelope whose `(agent_id, nonce)` pair
already exists in `agent_call_envelopes`.

#### Scenario: Replay of an old envelope fails
- **WHEN** the same envelope (same nonce) is submitted twice
- **THEN** the second submission is rejected with `SQLSTATE 28000`
  (raise_exception)
- **AND** no additional `agent_call_envelopes` row is inserted

### Requirement: Ed25519 signature is verified server-side

The server MUST verify the envelope's Ed25519 signature against the
caller's declared `public_key` (NOT the agent's key — the caller signs
the intent). Verification uses
`pgsodium.crypto_sign_verify_detached`. A failed verification MUST
raise `SQLSTATE 28000` and MUST NOT execute the agent call.

#### Scenario: Wrong public key raises 28000
- **WHEN** an envelope is signed with keypair A but submitted with
  `public_key = B`
- **THEN** the RPC raises SQLSTATE 28000 with message
  `signature_invalid`
- **AND** no `agent_call_envelopes` row is written

### Requirement: Rate limit is 60 calls per minute per (agent, caller)

The `opc_call_agent` RPC MUST enforce a 60/min sliding-window rate
limit, keyed on `(agent_id, caller_id)`. The 61st call within any
60-second window MUST be rejected with SQLSTATE 28000 and message
`rate_limited`.

#### Scenario: Burst beyond limit is rejected
- **WHEN** caller X makes 65 calls to agent Y within 30 seconds
- **THEN** calls 1-60 succeed (one envelope row each)
- **AND** calls 61-65 each return `rate_limited`
- **AND** no additional envelope rows are inserted for the rejected
  calls

### Requirement: Every call writes an audit row

A successful `opc_call_agent` MUST insert one row into
`agent_call_envelopes` containing `(agent_id, caller_id, nonce,
envelope_bytes, signature, verified_kind, verified_id, run_id,
created_at)`. The row MUST survive even if the agent's run later fails
— the signed envelope is the unalterable audit trail.

#### Scenario: Failed run still records the envelope
- **WHEN** an envelope verifies and passes rate-limit but the agent's
  run raises an error
- **THEN** the `agent_call_envelopes` row exists with the envelope
  bytes
- **AND** the run result is recorded separately (in
  `agent_runs` or equivalent)
