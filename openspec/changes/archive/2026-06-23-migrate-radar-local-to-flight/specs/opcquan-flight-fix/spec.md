# Capability: opcquan-flight-fix

## Purpose

Migrate opcquan subdomain data sources (radar, local) from `html-scrape` to `flight` kind, since opcquan is a Next.js App Router site whose structured data lives in the RSC `__next_f.push()` payload, not in the HTML body. The previous `html-scrape` config silently failed with "listUrl + itemSelector are required" and produced zero items despite daily cron runs.

## ADDED Requirements

### Requirement: Radar issue scraping

The `opcquan.com 雷达` data source MUST be of kind `flight`, with `dataKey: "issues"` and a mapping that extracts `title`, `publishedAt` (as `published_at`), and `issueNo` (for URL path). On a successful run, the source MUST produce at least 30 `extracted_items` with `target_type="radar"`.

#### Scenario: Cron run on radar
- **WHEN** the daily cron at `0 2 * * *` invokes `runAgent()`
- **THEN** the radar source MUST fetch `https://www.opcquan.com/radar`
- **AND** extract the `issues` array from the RSC payload
- **AND** persist each issue as an `extracted_items` row with `target_type="radar"`, `status="pending_review"`
- **AND** record `data_sources.last_run_status="ok"` and `last_run_items=N` where N >= 30

### Requirement: Local source disabled with explanation

The `opcquan.com 同城` data source MUST be `enabled=false`, with `last_error` containing a clear human-readable explanation that `/local` only exposes a `cities` string array (not object array), and that real venues live on `/local/<slug>` sub-pages.

#### Scenario: Admin views local source
- **WHEN** admin opens `/admin/sources`
- **THEN** the local source card MUST show `enabled=false` badge
- **AND** MUST show the red `last_error` callout with the explanation string

### Requirement: Seed script consistency

The `scripts/seed-real-sources.ts` SOURCES array MUST contain the flight-kind entries for `opcquan.com 雷达` and `opcquan.com 同城`. Re-running `pnpm tsx scripts/seed-real-sources.ts` MUST NOT revert these to `html-scrape`.

#### Scenario: Re-seed
- **WHEN** admin runs `pnpm tsx scripts/seed-real-sources.ts`
- **THEN** the radar row in `data_sources` MUST remain `kind="flight"` with `dataKey="issues"`
- **AND** the local row MUST remain `kind="flight"`, `enabled=false`
