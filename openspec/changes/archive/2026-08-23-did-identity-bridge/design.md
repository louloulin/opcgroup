## Context

RFC-001 Phase 0 (already shipped, commit ba0ebee) gave users data portability and
content addressing. Phase 1 layers the identity foundation so DIDs can travel
with exports/imports and so AI agents can hold their own credentials.

The current identity surface is intentionally minimal:
- `auth.users(id, email, ...)` is the only source of identity.
- `fingerprint.ts` derives an opaque hash from IP+UA (or salted user_id after
  Phase 0) for anonymous dedupe; nothing identifies users across platforms.
- AI Agents (curator, source-admin, etc.) call Supabase with the platform's
  `SUPABASE_SERVICE_ROLE_KEY` so there is no per-agent attribution.

We add a W3C DID layer that:
1. Lives alongside `auth.users.id` so RLS and existing APIs do not change.
2. Supports three DID methods chosen per RFC-001 ADR-001:
   `did:web` (auto-provisioned by OPC for users who sign in with WeChat /
   Google / email), `did:pkh` (EVM wallet users via EIP-4361 SIWE), `did:key`
   (Ed25519 for AI agents, no external dependency).
3. Is round-trippable through `/api/v1/me/export` so a user moving to a new
   node keeps their DIDs and so the platform can re-derive primary DID on
   import.

## Goals / Non-Goals

**Goals:**
- A user can have ≥1 DID, exactly one marked `is_primary = true`.
- A user can bind a wallet (did:pkh) by signing an EIP-4361 message.
- A user can bind WeChat (did:web auto-provisioned by OPC) by completing
  OAuth.
- An AI agent registered in `agents` can have a `did:key` row.
- `/profile` shows all DIDs with method badge + copy-to-clipboard.
- The export/import flow round-trips `user_identities` rows.

**Non-Goals:**
- No on-chain ENS / Lens / Farcaster binding (excluded by ADR-001).
- No DID-based login (Phase 1 only binds; login remains Supabase Auth).
  Login via wallet lands in a follow-up change.
- No key rotation UI for agents (admin-only SQL, manual).
- No did:web hosting from `did.opcgroup.cn` — we use `<node-host>/.well-known/did.json` placeholder; full did:web resolver ships in Phase 4 (federation).

## Decisions

### 1. DID methods: `did:web`, `did:pkh`, `did:key` only

We adopt the same three methods as ADR-001. `did:web` resolves to
`https://<node-host>/.well-known/did.json` (placeholder served by an admin-only
route in this change; full hosting lands in Phase 4). `did:pkh` is computed
client-side from `(chain_id, address)` as `did:pkh:eip155:1:0xABC...`. `did:key`
is computed from the agent's Ed25519 public key using the multicodec prefix
`0xed01` + base58btc.

**Alternatives considered:**
- `did:ethr` — rejected: requires on-chain resolver and RPC access.
- `did:ion` / `did:orb` — rejected: Microsoft/Square-only, requires anchoring
  service not available in mainland China.

### 2. SIWE verification: `viem` only

We use `viem.verifyMessage` against the EIP-4361 message and `expectedAddress`.
Bundle cost ~180 KB is acceptable because we lazy-import `viem` only inside the
SIWE route handler, not in the global bundle.

**Alternatives considered:**
- `ethers` v6 — similar API but heavier; rejected for bundle size.
- Hand-rolled secp256k1 — too risky; canonical signatures depend on EIP-191
  and EIP-2 rules that `viem` already handles correctly.

### 3. `user_identities` schema

```sql
create table user_identities (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  did         text not null,
  method      text not null check (method in ('web','pkh','key','email','wechat','google','github')),
  chain_id    integer,         -- only for did:pkh
  address     text,            -- only for did:pkh
  public_key  text,            -- only for did:key (base64)
  is_primary  boolean not null default false,
  verified_at timestamptz not null default now(),
  metadata    jsonb not null default '{}'::jsonb,
  unique (did),
  unique (user_id, method, address)
);
create unique index user_identities_one_primary on user_identities (user_id) where is_primary;
```

The partial unique index guarantees at most one `is_primary` row per user.

### 4. WeChat OAuth: server-side code-for-token

We follow the standard WeChat Open Platform authorization-code flow:
1. Client redirects to `/api/auth/wechat/start` with a CSRF state cookie.
2. Server redirects to `https://open.weixin.qq.com/connect/oauth2/authorize`
   with `appid`, `redirect_uri=<host>/api/auth/wechat/callback`, `state`.
3. Callback verifies `state`, exchanges code at
   `https://api.weixin.qq.com/sns/oauth2/access_token`, fetches userinfo, and
   upserts `user_identities(method='wechat')` + `auth.users` row.
4. We issue a Supabase session via `supabase.auth.admin.createSession`.

We do NOT bind to an existing user account in v1 — WeChat sign-in creates a
new auth.users row. Linking existing accounts lands in a follow-up.

### 5. `did:key` for agents: Ed25519 only

We use the W3C `did:key` spec for Ed25519:
- Multicodec: `0xed01` (varint).
- Multibase: `z` (base58btc).
- Result: `did:key:z6Mk...`.

Agents generate their keypair on first registration; the **private key is
stored encrypted at rest** using `pgsodium` or `pgcrypto` (we use `pgcrypto`
since it is already on Supabase). Phase 2 (Agent identity) will extend this
to signed envelopes for tool calls.

### 6. Export / import bump: `opc-export/v1` → `opc-export/v2`

Backward-compatible import:
- v1 zips skip `user_identities.json` (graceful no-op).
- v2 zips include `user_identities.json` filtered by `user_id`.
- Manifest `schema` field drives version selection.

## Risks / Trade-offs

- [WeChat appid/secret absent] → `/api/auth/wechat/*` returns 503 with
  `{error: "WeChat OAuth not configured"}`; UI hides the button.
- [SIWE bundle size] → lazy-import `viem` only in the wallet route handler.
- [DID resolution DNS failure] → cache for 1h; if cold, return
  `{did, resolved: null}` rather than failing the export.
- [did:web placeholder hosted by OPC] → users can later migrate to their own
  domain by re-binding; we provide a `did:web:relocate-to` migration helper.
- [Ed25519 private key loss for agents] → admin-only `agent_identities`
  table; key loss = manual agent re-registration. Documented in
  `docs/USER_GUIDE.md`.
- [Backward compat for existing Phase 0 exports] → importer accepts both
  v1 and v2 schemas; v1 zips get the same treatment as before.

## Migration Plan

1. Deploy migration `2026082X_user_dids.sql` (creates `user_identities`).
2. Deploy migration `2026082X_agent_dids.sql` (creates `agent_identities`
   + indexes).
3. Deploy API routes (`identity/dids/route.ts`,
   `identity/dids/wallet/route.ts`, `auth/wechat/start/route.ts`,
   `auth/wechat/callback/route.ts`).
4. Deploy `src/lib/identity/did.ts` + `identity-card.tsx`.
5. Update `src/app/api/v1/me/{export,import}/route.ts` to bump schema to v2
   and include / import `user_identities.json`.
6. Rollback: each migration is wrapped in a single transaction with a
   pre-deploy snapshot. To roll back, run the matching
   `supabase/migrations/2026082X_*_down.sql` (we ship these in the same
   patch).

## Open Questions

- Should WeChat sign-in **link** an existing `auth.users` instead of
  creating a new row? (Deferred to Phase 1.5.)
- Should `did:web` host be `<node>.opcgroup.cn` or per-user domain?
  (Deferred; v1 uses placeholder.)
- Should we publish the `did:key` derivation in `@/lib/identity/did.ts` or
  a separate package? (Decision: keep in `@/lib/identity/did.ts` for now.)