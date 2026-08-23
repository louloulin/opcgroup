# admin-routing-fix Specification

## Purpose
Eliminate the 5 production 404s and the radar schema-drift error that block admin operators from saving edits to events/tools/venues content and from opening the radar issues list. Fix the root cause (link + router.push paths and column mismatch) instead of adding redirects.

## ADDED Requirements

### Requirement: Radar issues link routes to real radar page

The "雷达" link rendered by `/admin/content/page.tsx` MUST navigate to a route that returns HTTP 200 (the real `/admin/radar` page), not `/admin/radar_issues` which 404s.

#### Scenario: Admin clicks Radar link from content admin
- **WHEN** an admin clicks the "雷达" link on `/admin/content`
- **THEN** the browser navigates to `/admin/radar`
- **AND** `/admin/radar` returns HTTP 200
- **AND** the rendered page contains the radar issues table (or a documented empty state, not a Next.js error boundary)

### Requirement: Content edit save redirects to correct admin subpath

After saving an `events`, `tools`, or `venues` edit form, the admin user MUST be redirected to the matching `/admin/{table}` listing page, not to `/admin/content/{table}` which 404s.

#### Scenario: Save edited event
- **WHEN** admin opens `/admin/content/events/{id}/edit`, modifies the row, and clicks "保存"
- **THEN** the browser navigates to `/admin/events`
- **AND** `/admin/events` returns HTTP 200
- **AND** the saved row is reflected in the events list (or a toast confirms success)

#### Scenario: Save edited tool
- **WHEN** admin saves `/admin/content/tools/{id}/edit`
- **THEN** browser navigates to `/admin/tools` (HTTP 200) and the new values appear in the list

#### Scenario: Save edited venue
- **WHEN** admin saves `/admin/content/venues/{id}/edit`
- **THEN** browser navigates to `/admin/venues` (HTTP 200) and the new values appear in the list

### Requirement: Radar page select columns match real DB schema

`/admin/radar` MUST query only columns that exist in `radar_issues`. Selecting any non-existent column currently raises PostgREST `PGRST204` and triggers a Next.js global error boundary.

#### Scenario: Radar page loads without schema error
- **WHEN** admin opens `/admin/radar`
- **THEN** the page MUST NOT throw `PGRST204`
- **AND** MUST render either the radar issues list or an explicit "no issues" empty state
- **AND** the underlying select statement MUST only request columns that exist on `radar_issues` (`id, title, issue, date, summary, source, created_at`)

### Requirement: Sidebar has no dead /admin/dashboard link

If `/admin/dashboard` is not a real route, the sidebar MUST NOT link to it. Real navigation continues to use `/admin`.

#### Scenario: Sidebar has no dead link
- **WHEN** admin loads `/admin` and inspects the sidebar
- **THEN** every nav link MUST resolve to HTTP 200 or to a route that renders a documented empty state without error
