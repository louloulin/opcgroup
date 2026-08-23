# agent-self-learning Specification

## Purpose
Discovery Agent currently uses fixed selectors / URLs. When a page changes, every cron run returns 0 items and the source silently becomes "partial" forever. We want adaptive selectors that retry with mutated candidates, and multi-modal capture (og:image / related links / embeds) so that downstream Curator and Chat Agent have richer material.

## ADDED Requirements

### Requirement: Selector retry on zero-result runs

When a `flight` or `html-scrape` run returns 0 items, the orchestrator MUST mutate the selector to the next candidate from a `selector_candidates` list and retry up to 3 times. Each attempt MUST be persisted to `agent_memory`.

#### Scenario: First attempt zero → retry with mutated selector
- **WHEN** a `flight` source returns 0 items on attempt 1
- **THEN** attempt 2 MUST use the next selector candidate
- **AND** an `agent_memory` row MUST exist for both attempts with `result_kind` and `selector` populated

#### Scenario: Three failed attempts mark source unhealthy
- **WHEN** attempt 1, 2, 3 all return 0 items
- **THEN** the source MUST be flagged `unhealthy` (e.g. via a `health_state` column or annotation in `last_error`)
- **AND** `data_sources.last_error` MUST explain that the selector is being re-learned

### Requirement: Auto-disable after sustained failures

A source whose `agent_memory` rows for the last 7 days show ≥10 `timeout` or `empty` results MUST be automatically `enabled=false` with `last_error='auto-disabled: N failures in 7 days'`.

#### Scenario: Sustained timeout source disabled
- **WHEN** RSSHub has timed out for source X on 10 of the last 14 cron runs
- **THEN** the next cron run MUST skip source X (because `enabled=false`)
- **AND** admin MUST see the auto-disable reason in `/admin/sources`

### Requirement: Multi-modal fetch captures og:image + links + embeds

`fetch-url` and `fetch-html-scrape` MUST extract at minimum: `og:image`, a curated `links` array (related / author / source), and any `enclosure` / embed assets. Results MUST be persisted as `extracted_assets` rows with `asset_type ∈ {image, link, embed, file}`.

#### Scenario: Article page extracts og:image
- **WHEN** `fetch-url` runs against an article page with `<meta property="og:image" content="…">`
- **THEN** an `extracted_assets` row MUST exist with `asset_type="image"`, `url=<og:image>`, and a SHA-256 of the URL (no binary download)

#### Scenario: HTML scrape extracts related links
- **WHEN** `fetch-html-scrape` extracts items from a page
- **THEN** any `<a>` matching a "related" / "author" / "source" heuristic MUST be persisted as `asset_type="link"` rows linked to the parent item
