# mastra-workflows Specification

## Purpose
Replace the synchronous `orchestrator.ts` for-loop with proper Mastra Workflows. Workflows give us suspend/resume (human review), parallel steps, and observability — and they let the `/admin/agent` page render a real timeline of where each run is paused.

## ADDED Requirements

### Requirement: Five named workflows

The codebase MUST ship five workflows: `discover-workflow`, `enrich-workflow`, `weekly-radar-workflow`, `health-check-workflow`, `user-onboarding-workflow`. Each MUST be registered on the Mastra instance.

#### Scenario: All workflows visible to Mastra
- **WHEN** `mastra.workflows` is inspected at runtime
- **THEN** all five workflows MUST be present with non-empty step lists

### Requirement: Discover workflow suspends for human review

`discover-workflow` MUST suspend after Curator scoring. Resume MUST be triggered by an admin action (`POST /api/admin/agent/approve`) and MUST mark items `status="published"`.

#### Scenario: Admin approves a batch
- **WHEN** discover-workflow completes Curator and suspends
- **THEN** a `mastra.workflows.discover.run.runs.<id>` suspended state MUST be visible to `/admin/agent`
- **AND** on `POST /api/admin/agent/approve` with that run id, the workflow MUST resume and the items MUST end up with `status="published"`

### Requirement: Health-check workflow runs daily

A cron MUST invoke `health-check-workflow` once per day. It MUST scan `agent_memory` for the last 7 days, mark persistently failing sources `enabled=false`, and write an audit row per affected source.

#### Scenario: Daily health check disables persistent failures
- **WHEN** the cron at `0 3 * * *` runs the health-check workflow
- **THEN** any source with ≥10 failures in the last 7 days MUST be set to `enabled=false` with the documented `last_error` string
- **AND** an `agent_memory` row MUST exist for each auto-disable with `result_kind="auto_disabled"`
