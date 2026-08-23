# Changelog

> 所有值得注意的项目变更都会记录在这里。格式基于 [Keep a Changelog](https://keepachangelog.com/)，
> 版本号遵循 [SemVer](https://semver.org/)。

## [Unreleased]

### Added
- Comprehensive documentation overhaul: top-tier README, QUICKSTART,
  DEVELOPMENT, DEPLOYMENT, API, TROUBLESHOOTING, FAQ, GLOSSARY.
- CONTRIBUTING / ARCHITECTURE updates.
- Decentralization roadmap (RFC-001, ADRs 001-002, strategy doc).
- **Phase 0 · data portability + content addressing** (RFC-001):
  - `content_cid` + `ipfs_uri` + `node_id` columns on 13 content tables
    (news / products / communities / radar_issues / radar_items / venues /
    tools / marketplace_listings / marketplace_reviews / community_notes /
    community_faqs / community_topics / extracted_items) with indexes and
    `opc-main` backfill.
  - `opc_compute_content_cid()` SQL function + 13 BEFORE INSERT/UPDATE
    triggers that compute a CIDv1 raw SHA-256 hash from normalized text.
  - `GET /api/v1/me/export` and `POST /api/v1/me/import` endpoints with
    HMAC-SHA256-signed STORE-method zip + manifest.json + signature.txt.
  - Minimal pure-Node zip encoder/decoder in `src/lib/portability/zip.ts`
    (no external `archiver` / `yauzl` dependency).
  - `DataPortabilityPanel` in `/profile` for export / import UI.
  - `getFingerprint()` accepts optional `userId` for cross-device stable
    identity, salted with `OPC_FINGERPRINT_SALT`.

### Added — Phase 1 · DID identity bridge (RFC-001)
- `user_identities` table (RLS-protected, partial unique index on
  `(user_id) WHERE is_primary` enforces exactly one primary DID per user)
  with triggers + `opc_set_primary_identity` RPC for atomic primary flip.
- `agent_identities` table holding `did:key` public keys + pgcrypto-encrypted
  Ed25519 private keys, with `opc_encrypt_agent_key` / `opc_decrypt_agent_key`
  helpers and a one-shot `opc_register_agent_identity` RPC.
- Identity library at `src/lib/identity/{did,siwe,wechat,agent-key}.ts`
  (zero-dep DID parser, base58btc codec, SIWE builder + viem verifier,
  WeChat OAuth helpers, WebCrypto Ed25519).
- API routes:
  - `GET  /api/v1/identity/dids`        — list caller's DIDs
  - `POST /api/v1/identity/dids/wallet` — bind did:pkh via SIWE
  - `GET  /api/v1/auth/siwe/nonce`      — mint single-use nonce
  - `GET  /api/auth/wechat/start`       — 302 to WeChat authorize
  - `GET  /api/auth/wechat/callback`    — exchange + upsert
- `/profile` IdentityCard with method badge + copy-to-clipboard; WeChat
  button auto-hidden when `WECHAT_APPID` is unset.
- Export/import bumped to `opc-export/v2`: when the caller has ≥1 DID the
  zip contains `user_identities.json`; v1 zips still import (backward
  compatible), and v2 imports stamp every row's `user_id` to the
  importing user.

### Security
- All new write paths call `recordAudit()` so identity changes show up in
  `opc_audit_log`. WeChat state cookie is single-use; SIWE nonce expires
  after 10 minutes.

## [0.1.0] - 2026-08-23

### Added
- **Core platform**: Next.js 16 + React 19 + Tailwind v4 + shadcn/ui app shell.
- **Database**: Supabase with 23 migrations, 7 content tables, 6 SECURITY DEFINER
  RPCs (registration, likes, view tracking, search history).
- **Features**:
  - Communities directory + detail + FAQ + city browse.
  - Plaza (products) with city filter / sort / tab switcher / like.
  - News list / detail with category filter and view tracking.
  - Weekly Radar (issues + items) with view tracking.
  - Local / city aggregation with ambassador entry points.
  - Cross-domain search with history tracking.
  - Solo-founder registration with Zod + honeypot + rate limit.
  - Data dashboard with Top 10 cities and Top 8 tags.
- **AI (Mastra)**:
  - Discovery Agent (RSS / HTML / JSON / CSV / Flight) with self-learning selectors.
  - Curator Agent (score / classify / dedupe / vector query / enrich).
  - Chat Agent with multi-provider model resolution and per-user memory.
  - 5 workflows: discover, enrich, health-check, weekly-radar, user-onboarding.
  - 14 tools + chat-relevance and discovery-quality evals.
  - MCP server + clients.
- **Marketplace v1 API**: listings, quotes, orders, review, auto-bid.
- **Admin console**: content moderation, model management, agent triggers,
  bulk approve/reject, source toggling, user management, run timeline.
- **Mobile shells**: Capacitor for Android (Gradle), iOS (Xcode + SPM),
  HarmonyOS (EntryAbility scaffold).
- **Static fallback**: `src/lib/data.ts` keeps the site buildable without
  Supabase env vars — CI, preview, and offline dev all work.
- **Initial commit history**: 18 atomic commits grouped by feature.

### Security
- RLS policies enforced; anon grants only via migration-tracked SQL.
- Service role key isolated to server components and `/api/admin/*`.
- Honeypot + rate limit on registration.
- Anon fingerprint for behavioral tracking (no PII).

[Unreleased]: https://github.com/opcgroup/opc-group/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/opcgroup/opc-group/releases/tag/v0.1.0
