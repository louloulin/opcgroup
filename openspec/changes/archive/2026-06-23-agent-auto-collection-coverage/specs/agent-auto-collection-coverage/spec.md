# Capability: agent-auto-collection-coverage

## Purpose

Ensure events / tools / venues three target_types each have at least one stable cron-driven source so the corresponding public pages don't depend solely on manual seed scripts. Failed or unverified sources MUST be kept in the table (with `enabled=false` + `last_error`) so the admin can discover them and re-enable when upstream stabilizes.

## ADDED Requirements

### Requirement: Stable tool RSS without RSSHub upstream

At least one `target_type="tool"` source MUST be a direct RSS feed (not proxied through RSSHub) and MUST persist at least 5 items per daily cron run.

#### Scenario: HelloGitHub daily run
- **WHEN** the daily cron at `0 2 * * *` invokes `runAgent()`
- **THEN** the `HelloGitHub 周刊` source MUST fetch `https://hellogithub.com/rss`
- **AND** MUST persist at least 5 `extracted_items` with `target_type="tool"`, `status="pending_review"`
- **AND** MUST record `data_sources.last_run_status="ok"` and `last_run_items >= 5`

### Requirement: Venue sources kept disabled with explanation

Per-city venue flight sources (e.g. `opcquan 同城 · 深圳 venues`) MUST be kept `enabled=false` with `last_error` describing the unverified dataKey risk, until admin manually verifies the dataKey in a browser inspector and re-enables.

#### Scenario: Admin views venue source card
- **WHEN** admin opens `/admin/sources` and looks at `opcquan 同城 · 深圳 venues`
- **THEN** the card MUST show `enabled=false` badge
- **AND** MUST show the red `last_error` callout explaining that the dataKey is unverified

### Requirement: Failed sources have last_error

Sources that fail during a cron run MUST have their `data_sources.last_error` field populated with the failure reason, AND the `data_sources` row MUST survive (not be deleted). Admin can then either re-enable (after upstream stabilizes) or remove manually.

#### Scenario: RSSHub upstream timeout
- **WHEN** a cron run times out on `https://rsshub.app/...` after 10s
- **THEN** `data_sources.last_run_status="failed"` MUST be written
- **AND** `data_sources.last_error` MUST contain the timeout message
- **AND** admin can re-run via `/admin/sources` Run now button to retry

## Modified Capabilities
(none)
