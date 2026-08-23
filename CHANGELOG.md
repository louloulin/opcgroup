# Changelog

> 所有值得注意的项目变更都会记录在这里。格式基于 [Keep a Changelog](https://keepachangelog.com/)，
> 版本号遵循 [SemVer](https://semver.org/)。

## [Unreleased]

### Added
- Comprehensive documentation overhaul: top-tier README, QUICKSTART,
  DEVELOPMENT, DEPLOYMENT, API, TROUBLESHOOTING, FAQ, GLOSSARY.
- CONTRIBUTING / ARCHITECTURE updates.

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
