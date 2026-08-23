# model-dedup Specification

## Purpose
The model resolver (`src/lib/agent/providers/resolver.ts`) writes a new row every time env changes, leaving 6 rows of `DeepSeek · deepseek-chat` with different UUIDs. `getActiveAiModel()` picks one but the others pollute the admin UI and risk being selected inconsistently.

## ADDED Requirements

### Requirement: Resolver upserts by (provider, name)

`src/lib/agent/providers/resolver.ts` MUST guarantee at most one row per `(provider, name)` pair with `enabled=true`. A second insert with the same pair MUST update the existing row in place (preserve UUID and `enabled` state) rather than insert.

#### Scenario: Second deepseek-chat row is upserted
- **WHEN** the resolver is called twice with `provider="deepseek"` and `name="deepseek-chat"`
- **THEN** exactly one row MUST exist with that pair after both calls
- **AND** the original UUID MUST be preserved

#### Scenario: Disabling then re-inserting re-enables existing row
- **WHEN** an admin disables an existing model row and the resolver inserts the same `(provider, name)` again
- **THEN** the existing row MUST be updated (not re-inserted) and MUST reflect the new env-derived fields

### Requirement: Admin /admin/models surfaces dedup state

`/admin/models` MUST visually group or label duplicates of the same `(provider, name)` so admin can spot accidental clones.

#### Scenario: Models page shows dedup hint
- **WHEN** admin opens `/admin/models`
- **THEN** duplicate `(provider, name)` rows MUST be marked (badge or grouped) so admin can act
- **AND** the active model badge MUST point at the single canonical row

### Requirement: getActiveAiModel is deterministic

After dedup, calling `getActiveAiModel()` repeatedly MUST always return the same row. No "race" between duplicate rows.

#### Scenario: Repeated RPC calls return same row
- **WHEN** `getActiveAiModel()` is invoked N times in succession
- **THEN** the returned row UUID MUST be identical every time
