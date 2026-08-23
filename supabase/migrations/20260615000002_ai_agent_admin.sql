-- OPC Group 增量：Admin + AI Agent + Review + 新模块（events/tools/venues）
-- 不破坏现有数据；为已有表添加 source/ai_extracted/published_at 字段

-- ============ 1. 已有表加列 ============
ALTER TABLE products
  ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'admin',
  ADD COLUMN IF NOT EXISTS ai_extracted BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ NOT NULL DEFAULT now();

ALTER TABLE news
  ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'admin',
  ADD COLUMN IF NOT EXISTS ai_extracted BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ NOT NULL DEFAULT now();

ALTER TABLE communities
  ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'admin',
  ADD COLUMN IF NOT EXISTS ai_extracted BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ NOT NULL DEFAULT now();

ALTER TABLE radar_issues
  ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'admin',
  ADD COLUMN IF NOT EXISTS ai_extracted BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ NOT NULL DEFAULT now();

CREATE INDEX IF NOT EXISTS idx_products_source ON products(source);
CREATE INDEX IF NOT EXISTS idx_products_ai_extracted ON products(ai_extracted);
CREATE INDEX IF NOT EXISTS idx_products_published_at ON products(published_at DESC);
CREATE INDEX IF NOT EXISTS idx_news_source ON news(source);
CREATE INDEX IF NOT EXISTS idx_communities_source ON communities(source);
CREATE INDEX IF NOT EXISTS idx_radar_issues_source ON radar_issues(source);

-- ============ 2. Admin users (FK to auth.users) ============
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL DEFAULT 'viewer' CHECK (role IN ('admin','editor','viewer')),
  display_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users read own row" ON users;
DROP POLICY IF EXISTS "Admins manage users" ON users;
CREATE POLICY "Users read own row" ON users FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Service role manages users" ON users FOR ALL USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

-- ============ 3. Data sources (AI Agent) ============
CREATE TABLE IF NOT EXISTS data_sources (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('rss','json-api','csv','url-quote')),
  config JSONB NOT NULL DEFAULT '{}',
  target_type TEXT NOT NULL DEFAULT 'product' CHECK (target_type IN ('community','product','news','radar','event','tool','venue')),
  enabled BOOLEAN NOT NULL DEFAULT false,
  last_run_at TIMESTAMPTZ,
  last_run_status TEXT,
  last_run_items INTEGER DEFAULT 0,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_data_sources_enabled ON data_sources(enabled);
CREATE INDEX IF NOT EXISTS idx_data_sources_target ON data_sources(target_type);

ALTER TABLE data_sources ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public read data_sources" ON data_sources;
DROP POLICY IF EXISTS "Service role manages data_sources" ON data_sources;
CREATE POLICY "Public read data_sources" ON data_sources FOR SELECT USING (true);
CREATE POLICY "Service role manages data_sources" ON data_sources FOR ALL USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

-- ============ 4. Agent runs ============
CREATE TABLE IF NOT EXISTS agent_runs (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  source_id TEXT NOT NULL REFERENCES data_sources(id) ON DELETE CASCADE,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'running' CHECK (status IN ('running','success','failed','partial')),
  items_fetched INTEGER NOT NULL DEFAULT 0,
  items_persisted INTEGER NOT NULL DEFAULT 0,
  items_deduped INTEGER NOT NULL DEFAULT 0,
  items_truncated INTEGER NOT NULL DEFAULT 0,
  error TEXT,
  llm_provider TEXT,
  duration_ms INTEGER
);

CREATE INDEX IF NOT EXISTS idx_agent_runs_source ON agent_runs(source_id);
CREATE INDEX IF NOT EXISTS idx_agent_runs_started ON agent_runs(started_at DESC);

ALTER TABLE agent_runs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Service role manages agent_runs" ON agent_runs;
CREATE POLICY "Service role manages agent_runs" ON agent_runs FOR ALL USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

-- ============ 5. Extracted items ============
CREATE TABLE IF NOT EXISTS extracted_items (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  source_id TEXT NOT NULL REFERENCES data_sources(id) ON DELETE CASCADE,
  run_id TEXT REFERENCES agent_runs(id) ON DELETE SET NULL,
  target_type TEXT NOT NULL,
  url TEXT NOT NULL,
  url_hash TEXT NOT NULL,
  title TEXT NOT NULL,
  summary TEXT,
  excerpt TEXT,
  image TEXT,
  author TEXT,
  published_at TIMESTAMPTZ,
  raw_text TEXT,
  raw_json JSONB,
  normalized_json JSONB,
  truncated BOOLEAN NOT NULL DEFAULT false,
  status TEXT NOT NULL DEFAULT 'pending_review' CHECK (status IN ('pending_review','approved','rejected','published','failed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_extracted_items_url_hash_recent
  ON extracted_items(url_hash, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_extracted_items_status ON extracted_items(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_extracted_items_source ON extracted_items(source_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_extracted_items_target ON extracted_items(target_type, status);

ALTER TABLE extracted_items ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Service role manages extracted_items" ON extracted_items;
CREATE POLICY "Service role manages extracted_items" ON extracted_items FOR ALL USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

-- ============ 6. Review queue ============
CREATE TABLE IF NOT EXISTS review_queue (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  extracted_item_id TEXT NOT NULL REFERENCES extracted_items(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  assigned_to UUID REFERENCES users(id),
  reason TEXT,
  decided_by UUID REFERENCES users(id),
  decided_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_review_queue_status ON review_queue(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_review_queue_target ON review_queue(target_type, status);

ALTER TABLE review_queue ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Service role manages review_queue" ON review_queue;
CREATE POLICY "Service role manages review_queue" ON review_queue FOR ALL USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

-- ============ 7. Audit log ============
CREATE TABLE IF NOT EXISTS audit_log (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  actor UUID REFERENCES users(id),
  action TEXT NOT NULL,
  target_table TEXT,
  target_id TEXT,
  payload JSONB,
  at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_log_at ON audit_log(at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_log_actor ON audit_log(actor, at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_log_target ON audit_log(target_table, target_id);

ALTER TABLE audit_log ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Service role manages audit_log" ON audit_log;
CREATE POLICY "Service role manages audit_log" ON audit_log FOR ALL USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

-- ============ 8. New modules: events / tools / venues ============
CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'meetup' CHECK (type IN ('meetup','hackathon','conference','demo-day','workshop','online')),
  city TEXT NOT NULL,
  country TEXT NOT NULL DEFAULT '中国',
  date TEXT NOT NULL,
  end_date TEXT,
  url TEXT,
  organizer TEXT,
  description TEXT NOT NULL DEFAULT '',
  tags TEXT[] NOT NULL DEFAULT '{}',
  source TEXT NOT NULL DEFAULT 'admin',
  ai_extracted BOOLEAN NOT NULL DEFAULT false,
  published_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_events_city ON events(city);
CREATE INDEX IF NOT EXISTS idx_events_date ON events(date);
CREATE INDEX IF NOT EXISTS idx_events_ai_extracted ON events(ai_extracted);

ALTER TABLE events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public read events" ON events;
DROP POLICY IF EXISTS "Service role manages events" ON events;
CREATE POLICY "Public read events" ON events FOR SELECT USING (true);
CREATE POLICY "Service role manages events" ON events FOR ALL USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

CREATE TABLE IF NOT EXISTS tools (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'productivity' CHECK (category IN ('productivity','dev','design','marketing','finance','communication','ai','analytics','other')),
  pricing TEXT,
  platforms TEXT[] NOT NULL DEFAULT '{}',
  source TEXT NOT NULL DEFAULT 'admin',
  ai_extracted BOOLEAN NOT NULL DEFAULT false,
  published_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tools_category ON tools(category);
CREATE INDEX IF NOT EXISTS idx_tools_ai_extracted ON tools(ai_extracted);

ALTER TABLE tools ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public read tools" ON tools;
DROP POLICY IF EXISTS "Service role manages tools" ON tools;
CREATE POLICY "Public read tools" ON tools FOR SELECT USING (true);
CREATE POLICY "Service role manages tools" ON tools FOR ALL USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

CREATE TABLE IF NOT EXISTS venues (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name TEXT NOT NULL,
  city TEXT NOT NULL,
  country TEXT NOT NULL DEFAULT '中国',
  address TEXT NOT NULL DEFAULT '',
  type TEXT NOT NULL DEFAULT 'coworking' CHECK (type IN ('coworking','library','cafe','hotel-office','university-incubator','private')),
  capacity INTEGER NOT NULL DEFAULT 0,
  price_range TEXT,
  amenities TEXT[] NOT NULL DEFAULT '{}',
  description TEXT NOT NULL DEFAULT '',
  url TEXT,
  source TEXT NOT NULL DEFAULT 'admin',
  ai_extracted BOOLEAN NOT NULL DEFAULT false,
  published_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_venues_city ON venues(city);
CREATE INDEX IF NOT EXISTS idx_venues_ai_extracted ON venues(ai_extracted);

ALTER TABLE venues ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public read venues" ON venues;
DROP POLICY IF EXISTS "Service role manages venues" ON venues;
CREATE POLICY "Public read venues" ON venues FOR SELECT USING (true);
CREATE POLICY "Service role manages venues" ON venues FOR ALL USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

-- ============ 9. RPC: approve / reject ============
CREATE OR REPLACE FUNCTION approve_extracted_item(
  p_id TEXT,
  p_actor UUID,
  p_overrides JSONB DEFAULT '{}'::jsonb
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_item extracted_items%ROWTYPE;
  v_queue review_queue%ROWTYPE;
  v_new_id TEXT;
  v_title TEXT;
  v_payload JSONB;
BEGIN
  SELECT * INTO v_item FROM extracted_items WHERE id = p_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'extracted_item not found: %', p_id;
  END IF;

  SELECT * INTO v_queue FROM review_queue WHERE extracted_item_id = p_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'review_queue row not found for %', p_id;
  END IF;

  v_title := COALESCE(p_overrides->>'title', v_item.title);
  v_payload := p_overrides;

  IF v_item.target_type = 'product' THEN
    v_new_id := COALESCE(p_overrides->>'id', gen_random_uuid()::text);
    INSERT INTO products (id, name, description, image, author, source, ai_extracted, published_at)
    VALUES (
      v_new_id,
      v_title,
      COALESCE(p_overrides->>'description', v_item.summary),
      COALESCE(p_overrides->>'image', v_item.image),
      COALESCE(p_overrides->>'author', v_item.author, 'unknown'),
      COALESCE(p_overrides->>'source', v_item.source_id, 'admin'),
      true,
      now()
    )
    ON CONFLICT (id) DO UPDATE SET
      name = EXCLUDED.name,
      description = EXCLUDED.description,
      updated_at = now();
  ELSIF v_item.target_type = 'news' THEN
    v_new_id := COALESCE(p_overrides->>'id', gen_random_uuid()::text);
    INSERT INTO news (id, title, summary, date, source, category, ai_extracted, published_at)
    VALUES (
      v_new_id,
      v_title,
      COALESCE(p_overrides->>'summary', v_item.summary),
      COALESCE(p_overrides->>'date', to_char(now(), 'YYYY-MM-DD')),
      COALESCE(p_overrides->>'origin', v_item.source_id, 'admin'),
      COALESCE(p_overrides->>'category', '科技'),
      true,
      now()
    )
    ON CONFLICT (id) DO UPDATE SET
      title = EXCLUDED.title,
      summary = EXCLUDED.summary;
  ELSIF v_item.target_type = 'event' THEN
    v_new_id := COALESCE(p_overrides->>'id', gen_random_uuid()::text);
    INSERT INTO events (id, name, type, city, date, url, organizer, description, tags, source, ai_extracted, published_at)
    VALUES (
      v_new_id,
      v_title,
      COALESCE(p_overrides->>'type', 'meetup'),
      COALESCE(p_overrides->>'city', '上海'),
      COALESCE(p_overrides->>'date', to_char(now(), 'YYYY-MM-DD')),
      COALESCE(p_overrides->>'url', v_item.url),
      COALESCE(p_overrides->>'organizer', v_item.author),
      COALESCE(p_overrides->>'description', v_item.summary, ''),
      COALESCE(ARRAY(SELECT jsonb_array_elements_text(p_overrides->'tags')), ARRAY[]::TEXT[]),
      v_item.source_id,
      true,
      now()
    )
    ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name;
  ELSIF v_item.target_type = 'tool' THEN
    v_new_id := COALESCE(p_overrides->>'id', gen_random_uuid()::text);
    INSERT INTO tools (id, name, description, url, category, pricing, platforms, source, ai_extracted, published_at)
    VALUES (
      v_new_id,
      v_title,
      COALESCE(p_overrides->>'description', v_item.summary, ''),
      v_item.url,
      COALESCE(p_overrides->>'category', 'productivity'),
      COALESCE(p_overrides->>'pricing', 'free'),
      COALESCE(ARRAY(SELECT jsonb_array_elements_text(p_overrides->'platforms')), ARRAY[]::TEXT[]),
      v_item.source_id,
      true,
      now()
    )
    ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name;
  ELSIF v_item.target_type = 'venue' THEN
    v_new_id := COALESCE(p_overrides->>'id', gen_random_uuid()::text);
    INSERT INTO venues (id, name, city, address, type, capacity, price_range, amenities, description, url, source, ai_extracted, published_at)
    VALUES (
      v_new_id,
      v_title,
      COALESCE(p_overrides->>'city', '上海'),
      COALESCE(p_overrides->>'address', ''),
      COALESCE(p_overrides->>'type', 'coworking'),
      COALESCE((p_overrides->>'capacity')::int, 0),
      COALESCE(p_overrides->>'price_range', ''),
      COALESCE(ARRAY(SELECT jsonb_array_elements_text(p_overrides->'amenities')), ARRAY[]::TEXT[]),
      COALESCE(p_overrides->>'description', v_item.summary, ''),
      v_item.url,
      v_item.source_id,
      true,
      now()
    )
    ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name;
  ELSIF v_item.target_type = 'community' THEN
    v_new_id := COALESCE(p_overrides->>'id', gen_random_uuid()::text);
    INSERT INTO communities (id, name, city, province, description, tags, price, verified, established, capacity, tenants, address, source, ai_extracted, published_at)
    VALUES (
      v_new_id,
      v_title,
      COALESCE(p_overrides->>'city', '上海'),
      COALESCE(p_overrides->>'province', '上海'),
      COALESCE(p_overrides->>'description', v_item.summary, ''),
      COALESCE(ARRAY(SELECT jsonb_array_elements_text(p_overrides->'tags')), ARRAY[]::TEXT[]),
      COALESCE(p_overrides->>'price', ''),
      COALESCE((p_overrides->>'verified')::bool, false),
      COALESCE(p_overrides->>'established', '2024年'),
      COALESCE((p_overrides->>'capacity')::int, 0),
      COALESCE((p_overrides->>'tenants')::int, 0),
      COALESCE(p_overrides->>'address', ''),
      v_item.source_id,
      true,
      now()
    )
    ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name;
  ELSIF v_item.target_type = 'radar' THEN
    v_new_id := COALESCE(p_overrides->>'id', gen_random_uuid()::text);
    INSERT INTO radar_issues (id, issue, title, date, summary, source, ai_extracted, published_at)
    VALUES (
      v_new_id,
      COALESCE((p_overrides->>'issue')::int, 100),
      v_title,
      COALESCE(p_overrides->>'date', to_char(now(), 'YYYY-MM-DD')),
      COALESCE(p_overrides->>'summary', v_item.summary, ''),
      v_item.source_id,
      true,
      now()
    )
    ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title;
  ELSE
    RAISE EXCEPTION 'unsupported target_type: %', v_item.target_type;
  END IF;

  UPDATE extracted_items SET status = 'published' WHERE id = p_id;
  UPDATE review_queue SET status = 'approved', decided_by = p_actor, decided_at = now() WHERE extracted_item_id = p_id;

  INSERT INTO audit_log (actor, action, target_table, target_id, payload)
  VALUES (p_actor, 'approve', v_item.target_type, v_new_id, jsonb_build_object('extracted_item_id', p_id, 'overrides', v_payload));

  RETURN jsonb_build_object('ok', true, 'target_table', v_item.target_type, 'target_id', v_new_id);
END;
$$;

GRANT EXECUTE ON FUNCTION approve_extracted_item(TEXT, UUID, JSONB) TO service_role;

CREATE OR REPLACE FUNCTION reject_extracted_item(
  p_id TEXT,
  p_actor UUID,
  p_reason TEXT DEFAULT ''
) RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  UPDATE extracted_items SET status = 'rejected' WHERE id = p_id;
  UPDATE review_queue SET status = 'rejected', decided_by = p_actor, decided_at = now(), reason = p_reason WHERE extracted_item_id = p_id;
  INSERT INTO audit_log (actor, action, target_table, target_id, payload)
  VALUES (p_actor, 'reject', 'extracted_items', p_id, jsonb_build_object('reason', p_reason));
END;
$$;

GRANT EXECUTE ON FUNCTION reject_extracted_item(TEXT, UUID, TEXT) TO service_role;
