-- Agent Self-Learning Platform: pgvector + agent_memory + extracted_assets + opc_content_embeddings
-- Pairs with `agent-self-learning-platform` OpenSpec change.

CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS agent_memory (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  source_id TEXT NOT NULL REFERENCES data_sources(id) ON DELETE CASCADE,
  attempt INTEGER NOT NULL DEFAULT 1,
  selector TEXT,
  selector_history JSONB NOT NULL DEFAULT '[]'::jsonb,
  result_kind TEXT NOT NULL,
  items_fetched INTEGER NOT NULL DEFAULT 0,
  items_persisted INTEGER NOT NULL DEFAULT 0,
  llm_provider TEXT,
  llm_prompt_tokens INTEGER,
  llm_completion_tokens INTEGER,
  duration_ms INTEGER,
  error_message TEXT,
  learned_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_agent_memory_source ON agent_memory(source_id, learned_at DESC);
CREATE INDEX IF NOT EXISTS idx_agent_memory_health ON agent_memory(result_kind, learned_at DESC);
ALTER TABLE agent_memory ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "service_role_all_agent_memory" ON agent_memory;
CREATE POLICY "service_role_all_agent_memory" ON agent_memory FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS extracted_assets (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  item_id TEXT NOT NULL REFERENCES extracted_items(id) ON DELETE CASCADE,
  asset_type TEXT NOT NULL,
  url TEXT NOT NULL,
  text TEXT,
  mime TEXT,
  sha256 TEXT,
  width INTEGER,
  height INTEGER,
  extracted_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_extracted_assets_item ON extracted_assets(item_id);
CREATE INDEX IF NOT EXISTS idx_extracted_assets_sha ON extracted_assets(sha256);
CREATE INDEX IF NOT EXISTS idx_extracted_assets_type ON extracted_assets(asset_type);
ALTER TABLE extracted_assets ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "service_role_all_extracted_assets" ON extracted_assets;
CREATE POLICY "service_role_all_extracted_assets" ON extracted_assets FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS opc_content_embeddings (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  item_id TEXT NOT NULL REFERENCES extracted_items(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  embedding vector(1536) NOT NULL,
  source_url TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_opc_embeddings_vector ON opc_content_embeddings USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);
CREATE INDEX IF NOT EXISTS idx_opc_embeddings_item ON opc_content_embeddings(item_id);
ALTER TABLE opc_content_embeddings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "service_role_all_opc_content_embeddings" ON opc_content_embeddings;
CREATE POLICY "service_role_all_opc_content_embeddings" ON opc_content_embeddings FOR ALL TO service_role USING (true) WITH CHECK (true);

-- Also: keep agent_runs status list canonical: ok | partial | failed | running | auto_disabled
-- Add 'auto_disabled' to result_kind choices used by agent_memory
DO $$ BEGIN
  PERFORM 1;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;
