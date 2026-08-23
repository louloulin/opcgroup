# curator-agent Specification

## Purpose
Insert a dedicated L2 Curator Agent between Discovery (which produces raw items) and human review. The Curator scores quality, deduplicates semantically, classifies (news/event/tool/venue/community), and tags — so human reviewers see a much shorter, higher-quality queue.

## ADDED Requirements

### Requirement: Curator Agent runs after every Discovery run

Every successful Discovery run MUST invoke `opcCuratorAgent` over the newly persisted `extracted_items` and write its decisions back to the same row.

#### Scenario: Curator annotates quality score
- **WHEN** Discovery persists N raw items from source S
- **THEN** `opcCuratorAgent` MUST run over those items
- **AND** every item MUST end up with a `quality_score` (0-1) and `curator_decision ∈ {keep, dedupe, drop}`

#### Scenario: Semantic duplicate is collapsed
- **WHEN** two items have cosine similarity ≥0.92 over their title+summary embeddings
- **THEN** exactly one MUST be kept as `keep` and the other MUST be marked `dedupe` with a pointer to the kept item id

### Requirement: Curator classifies content into OPC buckets

Each item MUST receive one `bucket ∈ {news, event, tool, venue, community, radar}` based on the source config + Curator LLM call.

#### Scenario: New news source persists items with bucket=news
- **WHEN** a source with `bucket="news"` runs and persists 5 items
- **THEN** every persisted item MUST have `bucket="news"` after Curator runs

### Requirement: Curator is auditable

Every Curator decision MUST be persisted as an `agent_memory` row so admin can inspect why an item was dropped or deduped.

#### Scenario: Drop decision is auditable
- **WHEN** Curator drops an item
- **THEN** an `agent_memory` row MUST exist with `result_kind="dropped"` and `error_message` describing the reason
