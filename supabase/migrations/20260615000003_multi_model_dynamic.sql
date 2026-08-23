-- ============ AI Model registry (multi-provider, dynamic switch) ============
-- 真实支持多个 LLM provider，每个 provider 都是 OpenAI-compatible 或 Anthropic-compatible：
--   openai    → api.openai.com
--   anthropic → api.anthropic.com
--   deepseek  → api.deepseek.com (OpenAI-compatible)
--   minimax   → api.minimax.io (OpenAI-compatible)
--   custom    → 用户指定的 base URL
--
-- Default 模型由 is_default=true 决定，运行时由 resolver.ts 读取。
-- 如果 DB 为空，resolver 回退到环境变量（OPENAI_API_KEY / ANTHROPIC_API_KEY / DEEPSEEK_API_KEY / MINIMAX_API_KEY）。

CREATE TABLE IF NOT EXISTS ai_models (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  label TEXT NOT NULL,
  provider TEXT NOT NULL CHECK (provider IN ('openai','anthropic','deepseek','minimax','custom')),
  model_name TEXT NOT NULL,
  base_url TEXT,
  api_key TEXT NOT NULL,
  max_tokens INTEGER NOT NULL DEFAULT 2048,
  temperature NUMERIC NOT NULL DEFAULT 0,
  is_default BOOLEAN NOT NULL DEFAULT false,
  enabled BOOLEAN NOT NULL DEFAULT true,
  last_used_at TIMESTAMPTZ,
  last_error TEXT,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_ai_models_default ON ai_models(is_default) WHERE is_default = true;
CREATE INDEX IF NOT EXISTS idx_ai_models_enabled ON ai_models(enabled, provider);

ALTER TABLE ai_models ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Service role manages ai_models" ON ai_models;
CREATE POLICY "Service role manages ai_models" ON ai_models FOR ALL USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

-- ============ Seed defaults (all disabled, no API key — admin must enable) ============
INSERT INTO ai_models (label, provider, model_name, base_url, api_key, is_default, enabled)
VALUES
  ('OpenAI · gpt-4o-mini (default)', 'openai', 'gpt-4o-mini', 'https://api.openai.com/v1', '__set_OPENAI_API_KEY__', true, false),
  ('DeepSeek · deepseek-chat', 'deepseek', 'deepseek-chat', 'https://api.deepseek.com/v1', '__set_DEEPSEEK_API_KEY__', false, false),
  ('DeepSeek · deepseek-reasoner', 'deepseek', 'deepseek-reasoner', 'https://api.deepseek.com/v1', '__set_DEEPSEEK_API_KEY__', false, false),
  ('MiniMax · MiniMax-ABAB6.5s-chat', 'minimax', 'MiniMax-ABAB6.5s-chat', 'https://api.minimax.io/v1', '__set_MINIMAX_API_KEY__', false, false),
  ('Anthropic · claude-3-5-haiku-latest', 'anthropic', 'claude-3-5-haiku-latest', 'https://api.anthropic.com', '__set_ANTHROPIC_API_KEY__', false, false)
ON CONFLICT DO NOTHING;

-- ============ RPC: get the active default model ============
CREATE OR REPLACE FUNCTION get_active_ai_model()
RETURNS TABLE (
  id TEXT, label TEXT, provider TEXT, model_name TEXT,
  base_url TEXT, api_key TEXT, max_tokens INTEGER, temperature NUMERIC
)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT id, label, provider, model_name,
         COALESCE(base_url, '') AS base_url,
         api_key, max_tokens, temperature
  FROM ai_models
  WHERE enabled = true AND is_default = true
  LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION get_active_ai_model() TO service_role;
