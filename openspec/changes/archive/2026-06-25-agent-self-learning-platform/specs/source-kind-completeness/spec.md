# source-kind-completeness Specification

## Purpose
The data-source creation form only exposes 4 of the 6 kinds the orchestrator supports (`rss`, `json-api`, `csv`, `url-quote`). `flight` and `html-scrape` are accepted by the runner but unreachable from the UI, blocking admin from creating the most-needed sources (14 of 24 existing rows are `flight`).

## ADDED Requirements

### Requirement: New source form supports all 6 kinds

The "新建数据源" form MUST expose every kind that `src/lib/agent/orchestrator.ts` accepts: `rss`, `json-api`, `csv`, `url-quote`, `flight`, `html-scrape`. No kind MAY be hidden behind a hard-coded type narrowing.

#### Scenario: Form shows six kind options
- **WHEN** admin opens `/admin/sources/new`
- **THEN** the kind `Select` MUST render 6 options with the labels used by the listing page (`kindLabel`)
- **AND** selecting `flight` or `html-scrape` MUST save the row with the exact kind string the orchestrator expects

#### Scenario: Saved flight source runs without kind error
- **WHEN** admin saves a new source with kind=`flight` and triggers a run
- **THEN** the orchestrator MUST dispatch the flight collector
- **AND** `data_sources.last_run_status` MUST transition to `ok`, `partial`, or `failed` (never `unknown_kind`)

### Requirement: Sources list labels every kind uniformly

The listing page MUST already label all 6 kinds (`kindLabel`) — this requirement locks that behavior so adding new kinds to the form does not regress the listing.

#### Scenario: Listing shows correct label for flight source
- **WHEN** admin opens `/admin/sources` and the DB has a `flight` source
- **THEN** the row MUST show the same Chinese label used by the form (`Flight 抓取`)
