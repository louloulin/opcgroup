# Capability: agent-sync-dashboard

## Purpose

Define the contract for the `/admin/sources` and `/admin/runs` pages so that admins can see, in real time, what the cron sync is doing, retry failed sources, and audit past runs. The dashboard is the operational view of the AI agent pipeline; if any requirement is unmet, admins will fall back to SSH + manual `pnpm agent:run` calls, defeating the purpose of having an admin UI.

## ADDED Requirements

### Requirement: Real-time last_run state on /admin/sources

The `/admin/sources` page MUST display, for each `data_sources` row, the most recent run outcome in the form `last_run_at` (timestamp) + `last_run_status` (one of `ok` / `failed` / `partial` / NULL) + `last_run_items` (count) + `last_error` (text, when present). The `kind` column MUST be rendered as a Chinese label (e.g. `html-scrape` → "HTML 抓取", `flight` → "Flight 抓取"). Failed rows MUST highlight `last_error` in a red callout block.

#### Scenario: Source has run successfully
- **WHEN** a `data_sources` row has `last_run_status="ok"`, `last_run_items=N`, `last_error=NULL`
- **THEN** the card MUST show a green "健康" badge and `last_run_at` as a localized timestamp
- **AND** the card MUST NOT show the red error callout

#### Scenario: Source has failed
- **WHEN** a `data_sources` row has `last_run_status="failed"` and `last_error` non-null
- **THEN** the card MUST show a destructive "失败" badge
- **AND** the card MUST show a red callout block with the `last_error` text (truncated but expandable via `title=` attribute)

#### Scenario: Source has never run
- **WHEN** a `data_sources` row has `last_run_at=NULL`
- **THEN** the card MUST show "从未" as the last-run timestamp
- **AND** the card MUST NOT show a success or failure badge

### Requirement: Run-now action

The `/admin/sources` page MUST expose a "Run now" button per row that, when clicked, POSTs `{sourceId}` to `/api/admin/agent/run` and refreshes the page on success. The button MUST be disabled while the request is in flight, and MUST display an inline error indicator if the response is `ok=false`.

#### Scenario: Admin clicks Run now on a healthy source
- **WHEN** admin clicks "Run now" on `data_sources.id=X`
- **THEN** `POST /api/admin/agent/run` is called with `body.sourceId=X`
- **AND** the response MUST be `{ok: true, triggeredBy: "manual", sourceId: X, results: [...]}`
- **AND** a new `agent_runs` row is created with `source_id=X` and `llm_provider="manual"`
- **AND** the page is refreshed, showing the new `last_run_at`

#### Scenario: Run now fails
- **WHEN** the orchestrator throws during the run
- **THEN** the response MUST be `{ok: false, error: "..."}` with HTTP 500
- **AND** the button MUST re-enable, and a small red `!` indicator MUST appear next to the button
- **AND** no audit row with `llm_provider="manual"` MUST be created (since the run never produced a `RunResult`)

### Requirement: Source filter on /admin/runs

The `/admin/runs` page MUST support filtering by `source_id` via the `?source=<id>` URL parameter. The filter bar MUST list every `data_sources` row + a special "全量同步 (cron)" entry that maps to `source_id=NULL`. Selecting a filter MUST be a server-rendered `<a href>`, not a client component.

#### Scenario: Filter by source
- **WHEN** admin visits `/admin/runs?source=<sourceId>`
- **THEN** the agent_runs query MUST include `.eq("source_id", "<sourceId>")`
- **AND** the matching source's link in the filter bar MUST be highlighted as active

#### Scenario: Filter to cron audit row
- **WHEN** admin visits `/admin/runs?source=null`
- **THEN** the agent_runs query MUST include `.is("source_id", null)`
- **AND** each rendered row MUST display the label "全量同步 (cron)" instead of the source name

#### Scenario: No filter
- **WHEN** admin visits `/admin/runs` with no `?source=` parameter
- **THEN** the page MUST show all 100 most-recent runs across all sources and cron
- **AND** the "全部" link in the filter bar MUST be highlighted as active

### Requirement: 7-day sync curve on /admin/sources

The `/admin/sources` page MUST render a 7-day bar chart at the top, where each bar represents one day and the height is proportional to the total `items_persisted` summed across all `agent_runs` for that day. The chart MUST exclude `llm_provider="cron"` runs (i.e. only show source-driven runs).

#### Scenario: Day with persisted items
- **WHEN** a day has N persisted items
- **THEN** the corresponding bar's height MUST be `(N / max) * 100` px, with a 4 px minimum
- **AND** the bar MUST show the day label (`MM-DD`) below and the count above

#### Scenario: Day with zero items
- **WHEN** a day has 0 persisted items
- **THEN** the bar MUST render at 4 px height (minimum) so the day label is still visible
- **AND** the count above MUST show `0`
