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

### Requirement: Signature is verified before any side effect

A signature failure MUST be the only condition that writes a
`rejected_reason` of `signature_invalid`. No agent run, no payment
event, no audit row beyond the rejection itself MUST be triggered.

#### Scenario: Bad signature writes only the rejection
- **WHEN** the signature cannot be verified by pgsodium
- **THEN** the RPC returns `signature_invalid`
- **AND** no row is added to `opc_agent_runs`
- **AND** no row is added to `opc_agent_payments`

### Requirement: Expired envelopes are rejected without a DB write

If `envelope.expires_at < now()`, the RPC MUST refuse the call and
MUST NOT insert any row into `agent_call_envelopes`.

#### Scenario: Expired envelope is silently dropped
- **WHEN** `expires_at` is 30 seconds in the past
- **THEN** the RPC returns `expired`
- **AND** `agent_call_envelopes` row count is unchanged
