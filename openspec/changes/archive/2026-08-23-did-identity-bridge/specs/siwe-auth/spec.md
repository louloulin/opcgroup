## ADDED Requirements

### Requirement: Wallet sign-in via EIP-4361 SIWE

The system MUST accept a SIWE-formatted message and EVM signature at
`POST /api/v1/identity/dids/wallet` and bind a `did:pkh` to the calling user
when the signature recovers to the claimed address.

#### Scenario: Valid SIWE message binds did:pkh
- **WHEN** an authenticated user POSTs `{message, signature}` where `message` follows EIP-4361 and `signature` recovers to the message's `address`
- **THEN** the server inserts a `user_identities` row with `method='pkh'`, `chain_id`, `address`, and `did=did:pkh:eip155:<chain>:<address>`
- **AND** the response is HTTP 200 with the new DID

#### Scenario: Invalid SIWE signature is rejected
- **WHEN** the signature does not recover to the message's `address`
- **THEN** the response is HTTP 401 with `{error: "Signature mismatch"}`
- **AND** no row is inserted

#### Scenario: SIWE message with wrong nonce is rejected
- **WHEN** the `nonce` in the SIWE message does not match the server-side nonce stored in the user's session
- **THEN** the response is HTTP 401 with `{error: "Invalid nonce"}`

### Requirement: SIWE message format is exactly EIP-4361

The system MUST generate SIWE messages that include `domain`, `address`,
`statement`, `uri`, `version`, `chain_id`, `nonce`, `issued_at`. A user MUST
be able to obtain a fresh nonce from `GET /api/v1/auth/siwe/nonce`.

#### Scenario: GET /api/v1/auth/siwe/nonce returns a fresh nonce
- **WHEN** an authenticated user requests a SIWE nonce
- **THEN** the response is HTTP 200 with `{nonce: "<8+ char base64>"}`
- **AND** the nonce is stored server-side keyed by user session