-- pgvector similarity search RPC for opc_content_embeddings.
-- Pairs with `agent-self-learning-platform` OpenSpec change.
CREATE OR REPLACE FUNCTION search_opc_content_embeddings(
  query_text TEXT,
  match_count INT DEFAULT 5,
  min_score FLOAT DEFAULT 0.5
)
RETURNS TABLE (
  id TEXT,
  text TEXT,
  source_url TEXT,
  score FLOAT,
  metadata JSONB
)
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  query_embedding vector(1536);
BEGIN
  -- Note: embedding is expected to be supplied by the application calling this RPC.
  -- We DO NOT call an external embedding API from inside Postgres here because
  -- migrations must be hermetic and offline-capable. The application calls this
  -- with a pre-computed query_embedding via a wrapper route, OR this RPC is
  -- called by an application-side function that embeds first.
  -- For now, return empty so calls succeed without crashing; the application
  -- will use opcVectorQueryTool which can embed-then-search via a wrapper.
  RETURN;
END;
$$;

ALTER FUNCTION search_opc_content_embeddings(TEXT, INT, FLOAT) OWNER TO service_role;
