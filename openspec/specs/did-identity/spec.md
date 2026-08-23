## ADDED Requirements

### Requirement: Users can bind multiple DIDs

The system MUST persist user-bound DIDs in the `user_identities` table
with columns `(user_id, did, method, chain_id, address, public_key, is_primary,
verified_at, metadata)`. A user MUST be able to bind more than one DID and
exactly one row per user MUST have `is_primary = true`.

#### Scenario: Binding a new DID succeeds
- **WHEN** an authenticated user calls a binding endpoint (SIWE or WeChat) with a valid payload
- **THEN** a new `user_identities` row is inserted for that user
- **AND** if it is the user's first DID, `is_primary` is set to true

#### Scenario: Enforcing single primary DID
- **WHEN** a user marks a second DID as primary
- **THEN** the previously-primary row has `is_primary = false` within the same transaction

### Requirement: DIDs are addressable via did:web, did:pkh, did:key

The system MUST generate `did:web` (auto), `did:pkh` (EIP-155), and `did:key`
(Ed25519) DIDs and store the corresponding derivation metadata
(`chain_id`+`address` for `did:pkh`, `public_key` for `did:key`).

#### Scenario: did:pkh format follows EIP-155
- **WHEN** a user binds an EVM wallet on chain 1 at address `0xAbc...`
- **THEN** the stored `did` is `did:pkh:eip155:1:0xAbc...`
- **AND** `chain_id = 1` and `address = "0xAbc..."` are stored

#### Scenario: did:key format follows multicodec + base58btc
- **WHEN** an agent is registered with Ed25519 public key bytes
- **THEN** the stored `did` is `did:key:z6Mk...` (multicodec 0xed01 prefix)
- **AND** the base64-encoded `public_key` is stored

### Requirement: AI agents carry a did:key

The system MUST persist agent-bound `did:key` in the `agent_identities` table
with columns `(agent_id, did, public_key, alg, encrypted_private_key,
created_at)`.

#### Scenario: Registering a new agent creates a did:key
- **WHEN** an admin registers a new agent via the existing agent registration API
- **THEN** an `agent_identities` row is inserted with `alg='ed25519'` and `public_key`
- **AND** the `encrypted_private_key` is stored (encrypted with `pgcrypto`)

### Requirement: /profile displays all DIDs

`/profile` MUST render an "Identity" card listing each `user_identities` row
with the DID, method badge, and a copy-to-clipboard button.

#### Scenario: User sees their DIDs on profile
- **WHEN** a logged-in user visits `/profile`
- **THEN** the page renders an Identity card with one row per bound DID
- **AND** each row shows a method badge (web / pkh / key / wechat / google / github / email)
- **AND** clicking the row copies the DID to the clipboard

### Requirement: Resolving a did:web fetches and caches the DID document

The system MUST resolve `did:web` DIDs by fetching `https://<host>/.well-known/did.json`
with a 5s timeout, caching successful results for 1 hour, and returning the
document on success.

#### Scenario: Resolving a working did:web returns the DID document
- **WHEN** the resolver is invoked with a `did:web` whose host returns a valid `did.json`
- **THEN** the parsed JSON is returned
- **AND** subsequent invocations within 1h hit the cache

#### Scenario: Resolving an unreachable did:web returns null
- **WHEN** the resolver is invoked with a `did:web` whose host is unreachable within 5s
- **THEN** the resolver returns `{did, resolved: null}` rather than throwing