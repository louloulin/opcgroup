-- OPC Group: 对标 opcquan.com 数据规模 + 模型广场
-- 1. 扩展 tools.category CHECK 约束，新增 writing + overseas
-- 2. 新增 model_catalog 表（18+ AI 模型公开元数据）
-- 3. RLS: model_catalog 公开读
-- 4. 索引优化

-- ============ 1. tools.category CHECK 扩展 ============
ALTER TABLE tools DROP CONSTRAINT IF EXISTS tools_category_check;
ALTER TABLE tools ADD CONSTRAINT tools_category_check
  CHECK (category IN ('productivity','dev','design','writing','overseas','marketing','finance','communication','ai','analytics','other'));

-- ============ 2. model_catalog 表（AI 模型公开对比）============
CREATE TABLE IF NOT EXISTS model_catalog (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name TEXT NOT NULL,                          -- 显示名 "GPT-4o"
  provider TEXT NOT NULL,                      -- openai/anthropic/deepseek/...
  category TEXT NOT NULL DEFAULT 'text' CHECK (category IN ('text','image','voice','embedding','video','multimodal')),
  input_price NUMERIC,                         -- ¥/1M tokens
  output_price NUMERIC,                        -- ¥/1M tokens
  context_window INTEGER,                      -- 上下文窗口
  multimodal BOOLEAN NOT NULL DEFAULT false,
  domestic BOOLEAN NOT NULL DEFAULT false,     -- 国内可直接用
  capabilities TEXT[] NOT NULL DEFAULT '{}',   -- ['function_calling','vision','json_mode']
  url TEXT,                                    -- 官方 API 地址
  description TEXT NOT NULL DEFAULT '',
  hot BOOLEAN NOT NULL DEFAULT false,          -- 首页热门推荐
  sort_order INTEGER NOT NULL DEFAULT 100,
  enabled BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_model_catalog_category ON model_catalog(category) WHERE enabled = true;
CREATE INDEX IF NOT EXISTS idx_model_catalog_provider ON model_catalog(provider) WHERE enabled = true;
CREATE INDEX IF NOT EXISTS idx_model_catalog_hot ON model_catalog(hot, sort_order) WHERE enabled = true AND hot = true;

ALTER TABLE model_catalog ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public read model_catalog" ON model_catalog;
CREATE POLICY "Public read model_catalog" ON model_catalog FOR SELECT USING (enabled = true);
DROP POLICY IF EXISTS "Service role manages model_catalog" ON model_catalog;
CREATE POLICY "Service role manages model_catalog" ON model_catalog FOR ALL USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');
