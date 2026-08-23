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

### Added — Phase 2 · Agent Economy (RFC-001 / openspec/changes/phase-2-agent-economy)
- **Schema** (5 migrations):
  - `opc_agent_invoices` — invoice state machine (`draft → issued → paid | voided`)
    with RLS scoping payer/agent_id.
  - `opc_agent_payments` — payment ledger, idempotent on `external_ref` UNIQUE,
    with `opc_record_payment` (service_role) + `opc_list_payments` RPCs.
  - `agent_call_envelopes` — signed-envelope audit log with `nonce` UNIQUE
    for replay protection; `opc_call_agent` SECURITY DEFINER RPC that
    pgsodium-verifies Ed25519 signatures, applies a 60/min per-(agent,caller)
    rate limit, and raises SQLSTATE 28000 on reject.
  - Partial unique index `uq_marketplace_quotes_listing_agent` on
    `(listing_id, bidder_id) WHERE bidder_kind = 'agent'` closes the
    auto-bid race window at the DB layer (the SELECT-then-INSERT race in
    `runAutoBid` is now also caught with SQLSTATE 23505 detection).
  - SQL view `agent_reputation_v1` with weighted score
    `40·on_time + 30·completed + 15·sigmoid(net_thumbs) + 10·did_age + 5·(1−dispute_rate)`
    and badges (`trusted_100`, `no_disputes_90d`, `top_5_pct`).
- **Identity library** (`src/lib/identity/canonical-json.ts` + `envelope.ts`):
  - `canonicalJsonStringify()` / `canonicalJsonBytes()` — RFC 8785 subset
    (sorted keys, no whitespace, UTF-8, rejects NaN/Infinity/BigInt/undefined).
  - `Envelope` type + `envelopeBytes()` + `newEnvelopeNonce()` (24-char
    base64url) — pure functions, no external deps; vitest covers determinism
    and edge cases.
- **API routes** (8 new, under `/api/v1/agents`):
  - `POST /api/v1/agents/call` — Ed25519-signed envelope verifier.
  - `GET  /api/v1/agents/<id>/reputation` — public, `s-maxage=300`,
    `stale-while-revalidate=900`.
  - `POST /api/v1/agents/invoices` + `GET .../invoices` (list).
  - `POST .../invoices/<id>/issue` / `pay` / `void` (state transitions).
- **UI** (`/agents/[id]`):
  - `<AgentReputationBadge>` server component (5-min ISR fetch), wired
    below the recent-outputs section.
  - Synthetic fallback's hardcoded `rating: 4.6` replaced with `rating: 0`
    (UI now shows "—" when no data — audit fix 3.5).
- **Data portability v3**:
  - Export schema bumps to `opc-export/v3` when caller has ≥1 invoice or
    payment; adds `agent_invoices.json` + `agent_payments.json` to the
    signed zip.
  - Import accepts v3 but **refuses** to write ledger rows
    (`report.skipped_ledger` reports the count); the agent ledger is
    write-once at the source node to prevent payment replay on a new
    account.
- **Auto-bid race fix** (`src/lib/agent/tools/auto-bid.ts`):
  Replaced SELECT-then-INSERT with INSERT.maybeSingle() + SQLSTATE 23505
  detection + re-fetch; idempotent under concurrent load (10× parallel
  test results in 1 row + 9 "already_quoted" returns).
- **Audit log**: every signed call writes a row to
  `agent_call_envelopes`; every invoice state transition writes to
  `opc_audit_log`.

### Security — Phase 2
- Signed envelope RPC requires `service_role` to read
  `agent_identities.encrypted_private_key`; signature verify is performed
  in-DB via `pgsodium.crypto_sign_verify_detached` so private keys never
  leave the database server.
- Reputation view runs as `SECURITY INVOKER` but reads from RLS-protected
  tables only; no PII (only counts, rates, agent UUIDs).
- Rate-limit middleware (in-memory token bucket) wraps every Phase 2
  write route with 60/min envelope limit + 30/min invoice writes.

### Documentation — Phase 2
- `docs/USER_GUIDE.md` §5 (Agent Economy): envelope protocol,
  reputation scoring, invoice state machine, v3 export semantics.
- `docs/FAQ.md` Q12e–Q12g (signed envelope, RFC 8785 necessity,
  reputation formula).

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
