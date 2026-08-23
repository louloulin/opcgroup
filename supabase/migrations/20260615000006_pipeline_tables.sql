-- OPC Group pipeline tables + RPCs + AI fields

-- ============ 用户表 ============
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'viewer' CHECK (role IN ('admin', 'editor', 'viewer')),
  display_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============ 数据源表 ============
CREATE TABLE IF NOT EXISTS data_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('rss', 'json-api', 'csv', 'url-quote', 'html-scrape')),
  target_type TEXT NOT NULL CHECK (target_type IN ('community', 'product', 'news', 'radar', 'event', 'tool', 'venue')),
  config JSONB NOT NULL DEFAULT '{}',
  enabled BOOLEAN NOT NULL DEFAULT true,
  last_run_at TIMESTAMPTZ,
  last_run_status TEXT,
  last_run_items INTEGER DEFAULT 0,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============ 提取项表 ============
CREATE TABLE IF NOT EXISTS extracted_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id UUID REFERENCES data_sources(id),
  run_id UUID,
  target_type TEXT NOT NULL,
  url TEXT NOT NULL DEFAULT '',
  url_hash TEXT NOT NULL,
  title TEXT,
  summary TEXT,
  excerpt TEXT,
  image TEXT,
  author TEXT,
  published_at TIMESTAMPTZ,
  raw_text TEXT,
  raw_json JSONB,
  normalized_json JSONB,
  truncated BOOLEAN NOT NULL DEFAULT false,
  status TEXT NOT NULL DEFAULT 'pending_review' CHECK (status IN ('pending_review', 'published', 'rejected', 'discarded')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============ 审核队列表 ============
CREATE TABLE IF NOT EXISTS review_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  extracted_item_id UUID NOT NULL REFERENCES extracted_items(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_by UUID REFERENCES users(id),
  reviewed_at TIMESTAMPTZ,
  review_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============ Agent 运行记录表 ============
CREATE TABLE IF NOT EXISTS agent_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id UUID REFERENCES data_sources(id),
  status TEXT NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'success', 'failed', 'partial')),
  llm_provider TEXT NOT NULL DEFAULT 'none',
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at TIMESTAMPTZ,
  items_fetched INTEGER DEFAULT 0,
  items_persisted INTEGER DEFAULT 0,
  items_deduped INTEGER DEFAULT 0,
  items_truncated INTEGER DEFAULT 0,
  duration_ms INTEGER,
  error TEXT
);

-- ============ AI 模型配置表 ============
CREATE TABLE IF NOT EXISTS ai_models (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  label TEXT NOT NULL,
  provider TEXT NOT NULL CHECK (provider IN ('openai', 'anthropic', 'deepseek', 'minimax', 'custom')),
  model_name TEXT NOT NULL,
  base_url TEXT,
  api_key TEXT,
  max_tokens INTEGER DEFAULT 2048,
  temperature REAL DEFAULT 0,
  is_default BOOLEAN NOT NULL DEFAULT false,
  enabled BOOLEAN NOT NULL DEFAULT true,
  last_used_at TIMESTAMPTZ,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============ 审计日志表 ============
CREATE TABLE IF NOT EXISTS audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES users(id),
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id UUID,
  payload JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============ opcquan 爬取状态表 ============
CREATE TABLE IF NOT EXISTS opcquan_crawl_state (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  last_seen_id TEXT,
  last_crawled_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  route TEXT NOT NULL DEFAULT 'products'
);

-- ============ 事件表 ============
CREATE TABLE IF NOT EXISTS events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  date TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  url TEXT,
  image TEXT,
  source TEXT,
  ai_extracted BOOLEAN NOT NULL DEFAULT false,
  source_post_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============ 工具表 ============
CREATE TABLE IF NOT EXISTS tools (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  url TEXT,
  category TEXT NOT NULL DEFAULT '',
  pricing TEXT NOT NULL DEFAULT '',
  image TEXT,
  source TEXT,
  ai_extracted BOOLEAN NOT NULL DEFAULT false,
  source_post_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============ 场地表 ============
CREATE TABLE IF NOT EXISTS venues (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  price TEXT NOT NULL DEFAULT '',
  capacity INTEGER DEFAULT 0,
  image TEXT,
  url TEXT,
  source TEXT,
  ai_extracted BOOLEAN NOT NULL DEFAULT false,
  source_post_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============ 产品点赞表 ============
CREATE TABLE IF NOT EXISTS product_likes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  fingerprint TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============ 产品表增加 AI 字段 ============
ALTER TABLE products ADD COLUMN IF NOT EXISTS category TEXT DEFAULT '';
ALTER TABLE products ADD COLUMN IF NOT EXISTS source TEXT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS ai_extracted BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE products ADD COLUMN IF NOT EXISTS source_post_id TEXT;

-- ============ 新闻表增加 AI 字段 ============
ALTER TABLE news ADD COLUMN IF NOT EXISTS image TEXT;
ALTER TABLE news ADD COLUMN IF NOT EXISTS source_post_id TEXT;
ALTER TABLE news ADD COLUMN IF NOT EXISTS ai_extracted BOOLEAN NOT NULL DEFAULT false;

-- ============ 社区表增加 AI 字段 ============
ALTER TABLE communities ADD COLUMN IF NOT EXISTS source TEXT;
ALTER TABLE communities ADD COLUMN IF NOT EXISTS ai_extracted BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE communities ADD COLUMN IF NOT EXISTS source_post_id TEXT;
ALTER TABLE communities ADD COLUMN IF NOT EXISTS summary TEXT;

-- ============ Pipeline 表索引 ============
CREATE INDEX IF NOT EXISTS idx_data_sources_enabled ON data_sources(enabled);
CREATE INDEX IF NOT EXISTS idx_extracted_items_source_id ON extracted_items(source_id);
CREATE INDEX IF NOT EXISTS idx_extracted_items_status ON extracted_items(status);
CREATE INDEX IF NOT EXISTS idx_extracted_items_url_hash ON extracted_items(url_hash);
CREATE INDEX IF NOT EXISTS idx_review_queue_status ON review_queue(status);
CREATE INDEX IF NOT EXISTS idx_agent_runs_source_id ON agent_runs(source_id);
CREATE INDEX IF NOT EXISTS idx_agent_runs_status ON agent_runs(status);
CREATE INDEX IF NOT EXISTS idx_audit_log_target ON audit_log(target_table, target_id);
CREATE INDEX IF NOT EXISTS idx_product_likes_product ON product_likes(product_id);
CREATE INDEX IF NOT EXISTS idx_product_likes_fingerprint ON product_likes(fingerprint);
CREATE INDEX IF NOT EXISTS idx_events_city ON events(city);
CREATE INDEX IF NOT EXISTS idx_tools_category ON tools(category);
CREATE INDEX IF NOT EXISTS idx_venues_city ON venues(city);

-- ============ Pipeline 表 RLS ============
ALTER TABLE data_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE extracted_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE review_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE agent_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_models ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE tools ENABLE ROW LEVEL SECURITY;
ALTER TABLE venues ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_likes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read events" ON events FOR SELECT USING (true);
CREATE POLICY "Public read tools" ON tools FOR SELECT USING (true);
CREATE POLICY "Public read venues" ON venues FOR SELECT USING (true);

-- ============ RPC: 审核通过 ============
CREATE OR REPLACE FUNCTION approve_extracted_item(
  p_item_id UUID, p_actor UUID, p_overrides JSONB DEFAULT '{}'
) RETURNS UUID AS $$
DECLARE v_item RECORD; v_new_id UUID; v_review_id UUID;
BEGIN
  SELECT * INTO v_item FROM extracted_items WHERE id = p_item_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'item not found'; END IF;
  CASE v_item.target_type
    WHEN 'product' THEN INSERT INTO products (name, description, image, author, source, ai_extracted, source_post_id)
      VALUES (COALESCE(p_overrides->>'title', v_item.title), COALESCE(p_overrides->>'summary', v_item.summary),
        COALESCE(p_overrides->>'image', v_item.image), COALESCE(p_overrides->>'author', v_item.author, 'AI Agent'),
        'agent', true, v_item.url) RETURNING id INTO v_new_id;
    WHEN 'news' THEN INSERT INTO news (title, summary, date, source, category, image, ai_extracted, source_post_id)
      VALUES (COALESCE(p_overrides->>'title', v_item.title), COALESCE(p_overrides->>'summary', v_item.summary),
        COALESCE(p_overrides->>'date', to_char(now(), 'YYYY-MM-DD')), COALESCE(p_overrides->>'source', 'AI Agent'),
        COALESCE(p_overrides->>'category', '综合'), COALESCE(p_overrides->>'image', v_item.image), true, v_item.url) RETURNING id INTO v_new_id;
    WHEN 'community' THEN INSERT INTO communities (name, city, province, description, ai_extracted, source_post_id, summary)
      VALUES (COALESCE(p_overrides->>'title', v_item.title), COALESCE(p_overrides->>'city', ''), COALESCE(p_overrides->>'province', ''),
        COALESCE(p_overrides->>'summary', v_item.summary), true, v_item.url, COALESCE(p_overrides->>'summary', v_item.summary)) RETURNING id INTO v_new_id;
    WHEN 'event' THEN INSERT INTO events (title, description, city, ai_extracted, source_post_id)
      VALUES (COALESCE(p_overrides->>'title', v_item.title), COALESCE(p_overrides->>'summary', v_item.summary),
        COALESCE(p_overrides->>'city', ''), true, v_item.url) RETURNING id INTO v_new_id;
    WHEN 'tool' THEN INSERT INTO tools (name, description, category, ai_extracted, source_post_id)
      VALUES (COALESCE(p_overrides->>'title', v_item.title), COALESCE(p_overrides->>'summary', v_item.summary),
        COALESCE(p_overrides->>'category', ''), true, v_item.url) RETURNING id INTO v_new_id;
    WHEN 'venue' THEN INSERT INTO venues (name, description, city, ai_extracted, source_post_id)
      VALUES (COALESCE(p_overrides->>'title', v_item.title), COALESCE(p_overrides->>'summary', v_item.summary),
        COALESCE(p_overrides->>'city', ''), true, v_item.url) RETURNING id INTO v_new_id;
    ELSE RAISE EXCEPTION 'Unknown target_type: %', v_item.target_type;
  END CASE;
  UPDATE extracted_items SET status = 'published', updated_at = now() WHERE id = p_item_id;
  UPDATE review_queue SET status = 'approved', reviewed_by = p_actor, reviewed_at = now()
    WHERE extracted_item_id = p_item_id AND status = 'pending' RETURNING id INTO v_review_id;
  INSERT INTO audit_log (actor_id, action, target_type, target_id, payload)
    VALUES (p_actor, 'approve', v_item.target_type, v_new_id,
      jsonb_build_object('extracted_item_id', p_item_id, 'review_id', v_review_id, 'overrides', p_overrides));
  RETURN v_new_id;
END; $$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============ RPC: 审核拒绝 ============
CREATE OR REPLACE FUNCTION reject_extracted_item(p_item_id UUID, p_actor UUID, p_reason TEXT DEFAULT '') RETURNS VOID AS $$
BEGIN
  UPDATE extracted_items SET status = 'rejected', updated_at = now() WHERE id = p_item_id;
  UPDATE review_queue SET status = 'rejected', reviewed_by = p_actor, reviewed_at = now(), review_note = p_reason
    WHERE extracted_item_id = p_item_id AND status = 'pending';
  INSERT INTO audit_log (actor_id, action, target_type, target_id, payload)
    VALUES (p_actor, 'reject', 'extracted_item', p_item_id, jsonb_build_object('reason', p_reason));
END; $$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============ RPC: 产品点赞（24h 去重） ============
CREATE OR REPLACE FUNCTION like_product(p_product_id UUID, p_fingerprint TEXT) RETURNS INTEGER AS $$
DECLARE v_likes INTEGER;
BEGIN
  IF EXISTS (SELECT 1 FROM product_likes WHERE product_id = p_product_id AND fingerprint = p_fingerprint AND created_at > now() - interval '24 hours') THEN
    SELECT likes INTO v_likes FROM products WHERE id = p_product_id; RETURN v_likes;
  END IF;
  INSERT INTO product_likes (product_id, fingerprint) VALUES (p_product_id, p_fingerprint);
  UPDATE products SET likes = likes + 1 WHERE id = p_product_id RETURNING likes INTO v_likes;
  RETURN v_likes;
END; $$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============ RPC: 统计 ============
CREATE OR REPLACE FUNCTION opc_stats() RETURNS JSONB AS $$
DECLARE result JSONB;
BEGIN
  SELECT jsonb_build_object(
    'communities', (SELECT count(*) FROM communities),
    'products', (SELECT count(*) FROM products),
    'news', (SELECT count(*) FROM news),
    'events', (SELECT count(*) FROM events),
    'tools', (SELECT count(*) FROM tools),
    'venues', (SELECT count(*) FROM venues),
    'radar_issues', (SELECT count(*) FROM radar_issues),
    'pending_reviews', (SELECT count(*) FROM review_queue WHERE status = 'pending'),
    'agent_runs', (SELECT count(*) FROM agent_runs),
    'data_sources', (SELECT count(*) FROM data_sources WHERE enabled = true)
  ) INTO result;
  RETURN result;
END; $$ LANGUAGE plpgsql SECURITY DEFINER;
