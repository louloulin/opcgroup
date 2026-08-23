# mastra-memory-rag Specification

## Purpose
Stand up the Memory + RAG substrate that the upgraded agents will consume: a single Postgres-backed vector store (pgvector), reusable Memory factory, and a vector query tool. Without this, Chat Agent cannot recall past sessions and Discovery cannot share knowledge across sources.

## ADDED Requirements

### Requirement: pgvector extension and three new tables

A migration MUST enable the `vector` extension and create three tables: `agent_memory`, `extracted_assets`, `opc_content_embeddings`. Indexes MUST cover the common query paths (`source_id, learned_at DESC` and a vector index for cosine distance).

#### Scenario: Migration applies cleanly on local Supabase
- **WHEN** the migration is applied via `supabase db reset` against a local pgvector-enabled Postgres
- **THEN** `agent_memory`, `extracted_assets`, and `opc_content_embeddings` MUST exist
- **AND** the `vector` extension MUST show in `\\dx`

### Requirement: Memory singleton uses PostgresStore + PgVector

`src/mastra/memory.ts` MUST export a singleton `Memory` instance configured with `PostgresStore` (working memory + threads) and `PgVector` (semantic recall). It MUST be importable by every agent in `src/mastra/agents/`.

#### Scenario: Imported Memory used by Chat Agent
- **WHEN** `opcChatAgent` is constructed with `memory: mastraMemory`
- **THEN** a user thread created via `memory.createThread()` MUST persist to Postgres
- **AND** subsequent messages MUST recall past messages for the same thread

### Requirement: opcVectorQueryTool exposes similarity search

`src/mastra/tools/vector-query.ts` MUST expose `opcVectorQueryTool` (built on `createVectorQueryTool`) over the `opc_content_embeddings` table. Agents MUST be able to call it with a natural-language query and receive top-K matches with their text + source URL.

#### Scenario: Agent queries the vector store
- **WHEN** an agent calls `opcVectorQueryTool` with `query="open source LLM ranking"` and `topK=5`
- **THEN** the response MUST be ≤5 items
- **AND** each item MUST include `text`, `source_url`, and `score`
- **AND** results MUST be ranked by descending score

### Requirement: Embed-content script bulk-loads existing items

`scripts/embed-content.ts` MUST iterate every `extracted_items` row, embed it via the active embedding model, and upsert into `opc_content_embeddings`. It MUST be idempotent: re-running MUST NOT create duplicate rows.

#### Scenario: First run embeds all items
- **WHEN** the script is executed on a fresh DB
- **THEN** every row in `extracted_items` MUST have a corresponding row in `opc_content_embeddings`

#### Scenario: Second run is idempotent
- **WHEN** the script is executed a second time without new items
- **THEN** the row count in `opc_content_embeddings` MUST NOT increase
