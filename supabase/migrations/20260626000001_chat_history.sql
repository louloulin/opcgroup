-- OPC Group: chat_history mirror
--
-- Pairs with `agent-self-learning-platform` OpenSpec change · task 8.6.
--
-- Why a separate mirror table instead of querying Mastra's internal
-- `@mastra/pg` tables? Two reasons:
--   1. Mastra loads PostgresStore lazily; in most test runs no `mastra_*`
--      tables exist, so the eval has nothing to read.
--   2. The eval schema is our own — we get to pick the columns (model,
--      latency_ms, tool_calls) that are useful for quality scoring without
--      parsing Mastra's internal storage shape.
--
-- The table mirrors user / assistant turns from `/api/chat` so the
-- chat-relevance eval can sample real data instead of running a dry-run.

CREATE TABLE IF NOT EXISTS chat_history (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  thread_id TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content TEXT NOT NULL,
  urls TEXT[] NOT NULL DEFAULT '{}'::text[],
  tool_calls JSONB NOT NULL DEFAULT '[]'::jsonb,
  model TEXT,
  latency_ms INTEGER,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_chat_history_thread ON chat_history(thread_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_chat_history_created ON chat_history(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_chat_history_role ON chat_history(role, created_at DESC);

ALTER TABLE chat_history ENABLE ROW LEVEL SECURITY;

-- service_role (the orchestrator + eval scripts) has full access
DROP POLICY IF EXISTS "service_role_all_chat_history" ON chat_history;
CREATE POLICY "service_role_all_chat_history" ON chat_history
  FOR ALL TO service_role USING (true) WITH CHECK (true);

-- public read for the dashboard (no PII expected; thread_id is per-session)
DROP POLICY IF EXISTS "public_read_chat_history" ON chat_history;
CREATE POLICY "public_read_chat_history" ON chat_history
  FOR SELECT USING (true);

GRANT ALL ON chat_history TO service_role;
GRANT SELECT ON chat_history TO anon;
GRANT SELECT ON chat_history TO authenticated;
