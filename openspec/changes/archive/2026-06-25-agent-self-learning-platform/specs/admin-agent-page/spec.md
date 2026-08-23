# admin-agent-page Specification

## Purpose
Today admin has no visibility into what the agent is doing or deciding. We need a single `/admin/agent` page that shows, for every source, a timeline of attempts + LLM calls + decisions — and lets admin approve suspended runs.

## ADDED Requirements

### Requirement: /admin/agent renders three-pane layout

`/admin/agent` MUST render a three-pane layout: left = source list with health badges, center = current source detail (recent attempts, selector history, last 3 raw items), right = timeline of last 30 attempts across all sources. Top = overview cards (total runs, success rate, self-corrected count, auto-disabled count).

#### Scenario: Page renders without errors
- **WHEN** admin opens `/admin/agent`
- **THEN** all four panes MUST render data fetched from `/api/admin/agent/memory`
- **AND** the page MUST NOT throw on empty data (empty states instead of errors)

### Requirement: Endpoints back the page

Three endpoints MUST back the page: `GET /api/admin/agent/memory?source_id=X` (timeline), `POST /api/admin/agent/retry` (manual retry with optional new selector), `POST /api/admin/agent/enable` (re-enable a disabled source).

#### Scenario: Manual retry triggers a new run
- **WHEN** admin clicks "重跑" on a failed source and confirms
- **THEN** `POST /api/admin/agent/retry` MUST invoke the orchestrator for that source
- **AND** a new `agent_memory` row MUST appear within 10s
