## Why

OPC Group users today are identified only by `auth.users.email` — a single point of
identity tied to Supabase Auth. This blocks the RFC-001 goals of "用户身份可携 /
跨节点可识别 / AI Agent 是头等公民": users cannot carry their identity across
platforms, agents cannot hold their own credentials, and node operators cannot
attest who a user is on a different node.

This change introduces a **W3C DID identity layer** that bridges Web2 OAuth
(China-friendly: 微信 / 手机号; international: GitHub / Google) with optional
self-sovereign credentials (EIP-4361 SIWE wallet signatures) and AI Agent
identities (Ed25519 `did:key`). All DIDs are stored alongside the existing
`auth.users.id` so RLS, exports, and existing APIs keep working unchanged.

## What Changes

- **`user_identities` table** mapping `(user_id, did, method, is_primary, verified_at)`
  with `user_id` FK to `auth.users(id)`; multiple DIDs per user, one primary.
- **`agent_identities` table** mapping `(agent_id, did, public_key, alg, created_at)`
  so every registered agent (curator, source-admin, etc.) has its own
  `did:key` and Ed25519 public key registered.
- **`GET /api/v1/identity/dids`** lists the caller's DIDs.
- **`POST /api/v1/identity/dids/wallet`** verifies an EIP-4361 SIWE message and
  binds `did:pkh` to the caller.
- **`POST /api/v1/identity/dids/wechat`** finishes the WeChat OAuth flow and
  binds `did:web` (auto-generated) to the caller.
- **`src/lib/identity/did.ts`** parses `did:web`, `did:pkh`, `did:key` and
  resolves `did:web` over HTTPS with a 5s timeout + cache.
- **`/profile`** page shows a "Decentralized identity" card listing all DIDs
  with badges (`web`, `pkh`, `key`) and a copy-to-clipboard button per row.
- **`/api/v1/me/export` and `/api/v1/me/import`** are extended to include
  `user_identities.json` (per RFC-001 Phase 0, manifest schema bumps to
  `opc-export/v2` and the importer accepts both v1 and v2).

## Capabilities

### New Capabilities

- `did-identity`: DID binding, listing, resolution; covers both user and
  agent identities. New spec file at `specs/did-identity/spec.md`.
- `siwe-auth`: wallet sign-in via EIP-4361. New spec at `specs/siwe-auth/spec.md`.
- `wechat-oauth`: WeChat OAuth callback. New spec at `specs/wechat-oauth/spec.md`.

### Modified Capabilities

- `data-portability`: export manifest schema bumps from `opc-export/v1` to
  `opc-export/v2` and gains `user_identities.json`. Importer is backward
  compatible with v1. Delta spec at
  `specs/data-portability/spec.md` under MODIFIED Requirements.

## Impact

- **Schema**: 2 new migrations under `supabase/migrations/2026082X_*`.
- **APIs**: 3 new routes under `src/app/api/v1/identity/`, plus the
  export/import extensions.
- **UI**: 1 new component (`identity-card.tsx`) embedded in
  `src/app/(main)/profile/page.tsx`.
- **Dependencies**: needs `viem` (or `ethers`) for SIWE verification and
  message hashing; estimated +180 KB to the bundle (acceptable since
  SIWE is lazy-loaded only when wallet sign-in is invoked).
- **Risks**:
  - WeChat OAuth requires appid/secret env vars; gracefully degrades when
    absent (returns 503 with "WeChat OAuth not configured").
  - SIWE verification uses `viem.verifyMessage` which is reliable but
    requires a one-line install.
  - DID resolution has DNS-dependent network calls; we cache aggressively.