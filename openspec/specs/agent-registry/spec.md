## ADDED Requirements

### Requirement: Agents are persisted in the `agents` table

The system MUST persist all Mastra agents in the `public.agents` table with
columns `(id, slug, display_name, owner_user_id, capabilities, status, created_at, updated_at)`.
A unique constraint on `slug` MUST exist. `status` MUST be one of
`active | disabled`.

#### Scenario: First access to an agent registers it
- **WHEN** a request hits `/api/agents/<slug>` or `/api/agents/<slug>/chat`
- **THEN** the system invokes `opc_register_agent(slug, display_name)`
- **AND** the `agents` row exists with `status='active'`

#### Scenario: Listing active agents returns only active
- **WHEN** an authenticated user requests `GET /api/agents`
- **THEN** the response is HTTP 200 with an array containing only `status='active'` agents

### Requirement: Agent runs are recorded in `agent_runs`

The system MUST persist every agent invocation in `public.agent_runs` with
columns `(id, agent_id, trigger_user_id, prompt, output, tokens_in, tokens_out,
status, error_message, started_at, finished_at, duration_ms)`. A run MUST be
inserted before the response stream begins (status=`running`) and updated to
`ok | error | timeout` on completion.

#### Scenario: Successful chat invocation records a run
- **WHEN** `/api/agents/<id>/chat` returns HTTP 200 to the caller
- **THEN** an `agent_runs` row exists with `status='ok'`, `trigger_user_id = auth.uid()`, and non-null `finished_at`

#### Scenario: Failed chat invocation records an error run
- **WHEN** `/api/agents/<id>/chat` returns HTTP 500 or 502
- **THEN** an `agent_runs` row exists with `status='error'`, `error_message` containing the underlying message, and non-null `finished_at`

### Requirement: Reputation is computed by trigger

The system MUST compute `public.agent_reputation.score` (0.00–5.00) as
`thumbs_up / (thumbs_up + thumbs_down) * 5`, rounded to 2dp. A trigger on
`agent_runs` MUST increment `completed_runs` / `failed_runs` accordingly.

#### Scenario: Successful run increments completed_runs
- **WHEN** an `agent_runs` row is updated from `running` to `ok`
- **THEN** the matching `agent_reputation.completed_runs` increases by 1

#### Scenario: All failed runs keep score NULL
- **WHEN** an agent has 0 thumbs_up and 0 thumbs_down
- **THEN** `agent_reputation.score` is NULL