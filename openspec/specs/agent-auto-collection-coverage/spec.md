# agent-auto-collection-coverage Specification

## Purpose
扩大 AI Agent 自动同步采集的覆盖面。在 opcquan.com 全站 Flight 抓取之上，新增至少 1 个 tool 直接 RSS 源（避开 RSSHub 超时）、3+ 个 event/venue 候选源（失败后 disable 并落 last_error），并为 opcquan 同城场地预留 per-city flight 源以便后续逐子页验证。
## Requirements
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

