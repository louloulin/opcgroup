## 1. Schema

- [ ] 1.1 Create `supabase/migrations/20260824_user_dids.sql`: `user_identities` table + partial unique index on `(user_id) WHERE is_primary`
- [ ] 1.2 Create `supabase/migrations/20260824_agent_dids.sql`: `agent_identities` table with `encrypted_private_key BYTEA` column
- [ ] 1.3 Add RLS: users can SELECT/INSERT/UPDATE/DELETE only their own `user_identities` rows
- [ ] 1.4 Add RLS: agents table protected; only service-role can write `agent_identities`

## 2. Identity library

- [ ] 2.1 Add `viem` to `package.json` dependencies
- [ ] 2.2 Create `src/lib/identity/did.ts` with `parseDid()`, `deriveDidPkh()`, `deriveDidKey()`, `resolveDidWeb()` (5s timeout + 1h cache)
- [ ] 2.3 Create `src/lib/identity/siwe.ts` wrapping `viem.verifyMessage` and a nonce store
- [ ] 2.4 Create `src/lib/identity/wechat.ts` wrapping the WeChat OAuth code-for-token exchange
- [ ] 2.5 Create `src/lib/identity/agent-key.ts` for Ed25519 keypair generation + pgcrypto encrypt/decrypt helpers

## 3. API routes

- [ ] 3.1 Create `src/app/api/v1/identity/dids/route.ts` GET → list caller's `user_identities`
- [ ] 3.2 Create `src/app/api/v1/identity/dids/wallet/route.ts` POST SIWE bind
- [ ] 3.3 Create `src/app/api/v1/auth/siwe/nonce/route.ts` GET fresh nonce
- [ ] 3.4 Create `src/app/api/auth/wechat/start/route.ts` redirect with state cookie
- [ ] 3.5 Create `src/app/api/auth/wechat/callback/route.ts` exchange + upsert
- [ ] 3.6 Add env vars to `.env.example`: `WECHAT_APPID`, `WECHAT_SECRET`

## 4. Profile UI

- [ ] 4.1 Create `src/app/(main)/profile/identity-card.tsx` listing DIDs with badge + copy button
- [ ] 4.2 Add "Bind Wallet" button to identity card that calls `/api/v1/auth/siwe/nonce` + opens SIWE modal
- [ ] 4.3 Wire `IdentityCard` into `src/app/(main)/profile/page.tsx`
- [ ] 4.4 Hide WeChat button when `WECHAT_APPID` is unset

## 5. Data portability integration

- [ ] 5.1 Bump export manifest schema to `opc-export/v2` when caller has ≥1 DID
- [ ] 5.2 Include `user_identities.json` in v2 zips (filtered by `user_id = auth.uid()`)
- [ ] 5.3 Update importer to accept both v1 and v2; for v2, upsert `user_identities` rows scoped to caller
- [ ] 5.4 Update `src/app/(main)/profile/data-portability-panel.tsx` to display `user_identities` count

## 6. Documentation

- [ ] 6.1 Update `docs/USER_GUIDE.md` (or create) with a "Decentralized identity" section
- [ ] 6.2 Update `CHANGELOG.md` `[Unreleased]` with Phase 1 entry
- [ ] 6.3 Update `docs/FAQ.md` to add Q&A on DIDs
- [ ] 6.4 Update `openspec/specs/data-portability/spec.md` to MODIFIED (Phase 0 spec already archived; sync happens before archive)

## 7. Verification

- [ ] 7.1 `pnpm lint` and `pnpm tsc --noEmit` pass
- [ ] 7.2 Manual: login → bind wallet via SIWE → see DID in profile → export → reimport → DID restored
- [ ] 7.3 Manual: configure `WECHAT_APPID` → visit `/api/auth/wechat/start` → complete flow → land on `/profile`
- [ ] 7.4 Confirm `viem` bundle only loads on `/api/v1/identity/dids/wallet` (build analyzer check)