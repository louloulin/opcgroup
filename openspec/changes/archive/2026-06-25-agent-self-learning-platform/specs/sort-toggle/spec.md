# sort-toggle Specification

## Purpose
Public pages all sort DESC by default. Some pages (`/events`, `/radar`) appear out-of-order due to data quality issues, while admin operators expect to flip between "newest first" and "earliest first" depending on the workflow. Also: `/admin/sources` failingCount currently counts never-run enabled sources as failing.

## ADDED Requirements

### Requirement: Public page sort toggle persists per user

Each public list page (`/news`, `/communities`, `/events`, `/plaza`, `/products`, `/tools`, `/venues`, `/radar`) MUST show a small toggle in the top-right of the list. Default is DESC ("最新优先"). User choice MUST persist via `?sort=asc|desc` URL param AND localStorage.

#### Scenario: User flips events to earliest first
- **WHEN** admin opens `/events` and clicks the sort toggle
- **THEN** the URL updates to `?sort=asc`
- **AND** the list re-renders with earliest first
- **AND** the choice persists after a full page reload

#### Scenario: Reload preserves user's sort choice
- **WHEN** admin reloads any page after picking a sort
- **THEN** the page MUST honor the persisted choice (localStorage) before URL param defaults

### Requirement: Sources page failingCount excludes never-run sources

`/admin/sources` `failingCount` MUST count only sources whose latest run ended in `failed` or `partial`. Enabled sources with `last_run_status = null` MUST NOT be counted as failing.

#### Scenario: New enabled source shows in enabled list, not failing list
- **WHEN** admin creates a new enabled source and the page re-renders before any run has happened
- **THEN** the failing counter MUST NOT include that source
- **AND** the source row MUST clearly indicate "尚未运行"
