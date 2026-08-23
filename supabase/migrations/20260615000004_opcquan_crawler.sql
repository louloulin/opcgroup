-- OPC Group: 真实 opcquan 爬虫 + html-scrape 数据源 + 内容扩展
-- 第 4 次迁移：加
--   1. data_sources.kind 增加 html-scrape
--   2. products/events/tools/venues/communities/news 加 category / og_image / summary / source_post_id
--   3. extracted_items 加 normalized (jsonb) / ai_provider / ai_model
--   4. opcquan_crawl_state 表（增量游标）
--   5. upsert_promoted_item RPC（通用 promote to typed table）
--   6. opc_stats() RPC（首页聚合统计）

-- ============ 1. data_sources.kind CHECK 扩展 ============
ALTER TABLE data_sources DROP CONSTRAINT IF EXISTS data_sources_kind_check;
ALTER TABLE data_sources ADD CONSTRAINT data_sources_kind_check
  CHECK (kind IN ('rss','json-api','csv','url-quote','html-scrape'));

-- ============ 2. products 加 category / slug / og_image / founder_id / source_post_id ============
ALTER TABLE products
  ADD COLUMN IF NOT EXISTS category TEXT,
  ADD COLUMN IF NOT EXISTS slug TEXT,
  ADD COLUMN IF NOT EXISTS og_image TEXT,
  ADD COLUMN IF NOT EXISTS founder_id TEXT,
  ADD COLUMN IF NOT EXISTS source_post_id TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_products_source_post_unique
  ON products(source, source_post_id) WHERE source_post_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category) WHERE category IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_products_slug ON products(slug) WHERE slug IS NOT NULL;

-- ============ 3. events 加 summary / og_image / city / source_post_id ============
ALTER TABLE events
  ADD COLUMN IF NOT EXISTS summary TEXT,
  ADD COLUMN IF NOT EXISTS og_image TEXT,
  ADD COLUMN IF NOT EXISTS city TEXT,
  ADD COLUMN IF NOT EXISTS source_post_id TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_events_source_post_unique
  ON events(source, source_post_id) WHERE source_post_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_events_city ON events(city) WHERE city IS NOT NULL;

-- ============ 4. tools 加 summary / og_image / source_post_id ============
ALTER TABLE tools
  ADD COLUMN IF NOT EXISTS summary TEXT,
  ADD COLUMN IF NOT EXISTS og_image TEXT,
  ADD COLUMN IF NOT EXISTS source_post_id TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_tools_source_post_unique
  ON tools(source, source_post_id) WHERE source_post_id IS NOT NULL;

-- ============ 5. venues 加 summary / og_image / city / source_post_id ============
ALTER TABLE venues
  ADD COLUMN IF NOT EXISTS summary TEXT,
  ADD COLUMN IF NOT EXISTS og_image TEXT,
  ADD COLUMN IF NOT EXISTS city TEXT,
  ADD COLUMN IF NOT EXISTS source_post_id TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_venues_source_post_unique
  ON venues(source, source_post_id) WHERE source_post_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_venues_city ON venues(city) WHERE city IS NOT NULL;

-- ============ 6. communities 加 summary / og_image / source_post_id ============
ALTER TABLE communities
  ADD COLUMN IF NOT EXISTS summary TEXT,
  ADD COLUMN IF NOT EXISTS og_image TEXT,
  ADD COLUMN IF NOT EXISTS source_post_id TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_communities_source_post_unique
  ON communities(source, source_post_id) WHERE source_post_id IS NOT NULL;

-- ============ 7. news 加 summary / og_image / source_post_id ============
ALTER TABLE news
  ADD COLUMN IF NOT EXISTS summary TEXT,
  ADD COLUMN IF NOT EXISTS og_image TEXT,
  ADD COLUMN IF NOT EXISTS source_post_id TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_news_source_post_unique
  ON news(source, source_post_id) WHERE source_post_id IS NOT NULL;

-- ============ 8. extracted_items 加 normalized / ai_provider / ai_model ============
ALTER TABLE extracted_items
  ADD COLUMN IF NOT EXISTS normalized JSONB,
  ADD COLUMN IF NOT EXISTS ai_provider TEXT,
  ADD COLUMN IF NOT EXISTS ai_model TEXT;

-- ============ 9. opcquan_crawl_state 增量游标表 ============
CREATE TABLE IF NOT EXISTS opcquan_crawl_state (
  source_key TEXT PRIMARY KEY,
  last_seen_id TEXT,
  last_crawled_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  items_crawled INTEGER NOT NULL DEFAULT 0,
  meta JSONB NOT NULL DEFAULT '{}'::jsonb
);

ALTER TABLE opcquan_crawl_state ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Service role manages opcquan_crawl_state" ON opcquan_crawl_state;
CREATE POLICY "Service role manages opcquan_crawl_state" ON opcquan_crawl_state
  FOR ALL USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

-- ============ 10. RPC: upsert_promoted_item 通用版 promote ============
-- 审核通过后原子写入对应类型的目标表，ON CONFLICT 避免重复
CREATE OR REPLACE FUNCTION upsert_promoted_item(
  p_review_id TEXT,
  p_target_table TEXT
) RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_item extracted_items%ROWTYPE;
  v_review review_queue%ROWTYPE;
  v_new_id TEXT;
BEGIN
  SELECT * INTO v_review FROM review_queue WHERE id = p_review_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'review % not found', p_review_id; END IF;

  SELECT * INTO v_item FROM extracted_items WHERE id = v_review.extracted_item_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'extracted_item % not found', v_review.extracted_item_id; END IF;

  IF p_target_table = 'products' THEN
    INSERT INTO products (id, name, description, image, author, source, ai_extracted, published_at, category, og_image, source_post_id)
    VALUES (
      COALESCE(v_item.source_post_id, v_item.id),
      COALESCE(v_item.title, 'Untitled'),
      COALESCE(v_item.excerpt, v_item.summary, ''),
      v_item.image,
      COALESCE(v_item.author, 'anonymous'),
      v_item.source,
      true,
      COALESCE(v_item.published_at, now()),
      v_item.normalized->>'category',
      v_item.image,
      v_item.source_post_id
    )
    ON CONFLICT (id) DO UPDATE SET
      name = EXCLUDED.name, description = EXCLUDED.description, image = EXCLUDED.image,
      og_image = EXCLUDED.og_image, category = EXCLUDED.category, updated_at = now()
    RETURNING id INTO v_new_id;
  ELSIF p_target_table = 'news' THEN
    INSERT INTO news (id, title, summary, content, image, source, ai_extracted, published_at, og_image, source_post_id)
    VALUES (
      COALESCE(v_item.source_post_id, v_item.id),
      COALESCE(v_item.title, 'Untitled'),
      COALESCE(v_item.summary, ''),
      COALESCE(v_item.excerpt, ''),
      v_item.image, v_item.source, true,
      COALESCE(v_item.published_at, now()),
      v_item.image, v_item.source_post_id
    )
    ON CONFLICT (id) DO UPDATE SET
      title = EXCLUDED.title, summary = EXCLUDED.summary, content = EXCLUDED.content,
      image = EXCLUDED.image, updated_at = now()
    RETURNING id INTO v_new_id;
  ELSIF p_target_table = 'events' THEN
    INSERT INTO events (id, title, summary, image, source, ai_extracted, published_at, og_image, source_post_id, city)
    VALUES (
      COALESCE(v_item.source_post_id, v_item.id),
      COALESCE(v_item.title, 'Untitled'),
      COALESCE(v_item.summary, ''),
      v_item.image, v_item.source, true,
      COALESCE(v_item.published_at, now()),
      v_item.image, v_item.source_post_id,
      v_item.normalized->>'city'
    )
    ON CONFLICT (id) DO UPDATE SET
      title = EXCLUDED.title, summary = EXCLUDED.summary, image = EXCLUDED.image,
      city = EXCLUDED.city, updated_at = now()
    RETURNING id INTO v_new_id;
  ELSIF p_target_table = 'tools' THEN
    INSERT INTO tools (id, name, summary, image, source, ai_extracted, published_at, og_image, source_post_id)
    VALUES (
      COALESCE(v_item.source_post_id, v_item.id),
      COALESCE(v_item.title, 'Untitled'),
      COALESCE(v_item.summary, ''),
      v_item.image, v_item.source, true,
      COALESCE(v_item.published_at, now()),
      v_item.image, v_item.source_post_id
    )
    ON CONFLICT (id) DO UPDATE SET
      name = EXCLUDED.name, summary = EXCLUDED.summary, image = EXCLUDED.image, updated_at = now()
    RETURNING id INTO v_new_id;
  ELSIF p_target_table = 'venues' THEN
    INSERT INTO venues (id, name, summary, image, source, ai_extracted, published_at, og_image, source_post_id, city)
    VALUES (
      COALESCE(v_item.source_post_id, v_item.id),
      COALESCE(v_item.title, 'Untitled'),
      COALESCE(v_item.summary, ''),
      v_item.image, v_item.source, true,
      COALESCE(v_item.published_at, now()),
      v_item.image, v_item.source_post_id,
      v_item.normalized->>'city'
    )
    ON CONFLICT (id) DO UPDATE SET
      name = EXCLUDED.name, summary = EXCLUDED.summary, image = EXCLUDED.image,
      city = EXCLUDED.city, updated_at = now()
    RETURNING id INTO v_new_id;
  ELSIF p_target_table = 'communities' THEN
    INSERT INTO communities (id, name, summary, image, source, ai_extracted, published_at, og_image, source_post_id)
    VALUES (
      COALESCE(v_item.source_post_id, v_item.id),
      COALESCE(v_item.title, 'Untitled'),
      COALESCE(v_item.summary, ''),
      v_item.image, v_item.source, true,
      COALESCE(v_item.published_at, now()),
      v_item.image, v_item.source_post_id
    )
    ON CONFLICT (id) DO UPDATE SET
      name = EXCLUDED.name, summary = EXCLUDED.summary, image = EXCLUDED.image, updated_at = now()
    RETURNING id INTO v_new_id;
  ELSE
    RAISE EXCEPTION 'unsupported target table: %', p_target_table;
  END IF;

  UPDATE review_queue
  SET status = 'approved', reviewed_at = now()
  WHERE id = p_review_id;

  RETURN v_new_id;
END;
$$;

GRANT EXECUTE ON FUNCTION upsert_promoted_item(TEXT, TEXT) TO service_role;

-- ============ 11. opc_stats() 聚合统计（首页/雷达页用）============
CREATE OR REPLACE FUNCTION opc_stats()
RETURNS TABLE (
  total_products BIGINT, total_news BIGINT, total_events BIGINT,
  total_tools BIGINT, total_venues BIGINT, total_communities BIGINT,
  pending_review BIGINT, total_runs BIGINT, last_run_at TIMESTAMPTZ
)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    (SELECT count(*) FROM products),
    (SELECT count(*) FROM news),
    (SELECT count(*) FROM events),
    (SELECT count(*) FROM tools),
    (SELECT count(*) FROM venues),
    (SELECT count(*) FROM communities),
    (SELECT count(*) FROM review_queue WHERE status = 'pending'),
    (SELECT count(*) FROM agent_runs),
    (SELECT MAX(finished_at) FROM agent_runs WHERE status IN ('success','partial'))
$$;

GRANT EXECUTE ON FUNCTION opc_stats() TO anon, authenticated, service_role;
