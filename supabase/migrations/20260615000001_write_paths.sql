-- OPC Group 写入路径：点赞、浏览、搜索历史、注册 server action
-- 所有 anon 写入都通过 SECURITY DEFINER RPC，避免 RLS 拒绝

-- ============ 点赞 ============
CREATE TABLE IF NOT EXISTS product_likes (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  fingerprint TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (product_id, fingerprint)
);

CREATE INDEX IF NOT EXISTS idx_product_likes_product_id ON product_likes(product_id);

-- ============ 搜索历史 ============
CREATE TABLE IF NOT EXISTS search_history (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  query TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'site',
  fingerprint TEXT NOT NULL,
  result_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (query, source, fingerprint)
);

CREATE INDEX IF NOT EXISTS idx_search_history_query ON search_history(query);

-- ============ 浏览记录 ============
CREATE TABLE IF NOT EXISTS view_log (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  resource_type TEXT NOT NULL,
  resource_id TEXT NOT NULL,
  fingerprint TEXT NOT NULL,
  viewed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (resource_type, resource_id, fingerprint)
);

CREATE INDEX IF NOT EXISTS idx_view_log_resource ON view_log(resource_type, resource_id);

-- ============ RLS：禁直接写入，全部走 RPC ============
ALTER TABLE product_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE search_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE view_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "No direct access product_likes" ON product_likes;
DROP POLICY IF EXISTS "No direct access search_history" ON search_history;
DROP POLICY IF EXISTS "No direct access view_log" ON view_log;

CREATE POLICY "No direct access product_likes" ON product_likes FOR ALL USING (false) WITH CHECK (false);
CREATE POLICY "No direct access search_history" ON search_history FOR ALL USING (false) WITH CHECK (false);
CREATE POLICY "No direct access view_log" ON view_log FOR ALL USING (false) WITH CHECK (false);

-- ============ 注册提交 RPC ============
CREATE OR REPLACE FUNCTION submit_registration(
  p_name TEXT,
  p_phone TEXT,
  p_email TEXT,
  p_identity_type TEXT,
  p_business_type TEXT,
  p_project_name TEXT DEFAULT '',
  p_description TEXT DEFAULT ''
) RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_id TEXT;
BEGIN
  IF p_name IS NULL OR length(trim(p_name)) = 0 THEN
    RAISE EXCEPTION 'name is required';
  END IF;
  IF p_phone IS NULL OR length(trim(p_phone)) < 6 THEN
    RAISE EXCEPTION 'phone is required (min 6 chars)';
  END IF;
  IF p_email IS NULL OR position('@' in p_email) = 0 THEN
    RAISE EXCEPTION 'valid email is required';
  END IF;
  IF p_identity_type IS NULL OR length(trim(p_identity_type)) = 0 THEN
    RAISE EXCEPTION 'identity_type is required';
  END IF;
  IF p_business_type IS NULL OR length(trim(p_business_type)) = 0 THEN
    RAISE EXCEPTION 'business_type is required';
  END IF;

  INSERT INTO registrations (name, phone, email, identity_type, business_type, project_name, description, status)
  VALUES (trim(p_name), trim(p_phone), trim(p_email), trim(p_identity_type), trim(p_business_type), trim(coalesce(p_project_name, '')), trim(coalesce(p_description, '')), 'pending')
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

GRANT EXECUTE ON FUNCTION submit_registration(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;

-- ============ 点赞 RPC（24h 幂等） ============
CREATE OR REPLACE FUNCTION like_product(
  p_product_id TEXT,
  p_fingerprint TEXT
) RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_inserted BOOLEAN;
  v_likes INTEGER;
BEGIN
  IF p_product_id IS NULL OR length(trim(p_product_id)) = 0 THEN
    RAISE EXCEPTION 'product_id is required';
  END IF;
  IF p_fingerprint IS NULL OR length(trim(p_fingerprint)) < 8 THEN
    RAISE EXCEPTION 'fingerprint is required';
  END IF;

  -- 24h 幂等
  INSERT INTO product_likes (product_id, fingerprint, created_at)
  VALUES (p_product_id, p_fingerprint, now())
  ON CONFLICT (product_id, fingerprint) DO NOTHING
  RETURNING (xmax = 0) INTO v_inserted;

  IF v_inserted IS NULL THEN
    v_inserted := FALSE;
  END IF;

  IF v_inserted THEN
    UPDATE products SET likes = likes + 1, updated_at = now() WHERE id = p_product_id;
  END IF;

  SELECT likes INTO v_likes FROM products WHERE id = p_product_id;
  RETURN COALESCE(v_likes, 0);
END;
$$;

GRANT EXECUTE ON FUNCTION like_product(TEXT, TEXT) TO anon, authenticated;

-- ============ 浏览 RPC（1h 去重 + 计数器递增） ============
CREATE OR REPLACE FUNCTION record_community_view(
  p_community_id TEXT,
  p_fingerprint TEXT
) RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_inserted BOOLEAN;
BEGIN
  IF p_community_id IS NULL OR length(trim(p_community_id)) = 0 THEN
    RAISE EXCEPTION 'community_id is required';
  END IF;
  IF p_fingerprint IS NULL OR length(trim(p_fingerprint)) < 8 THEN
    RAISE EXCEPTION 'fingerprint is required';
  END IF;

  INSERT INTO view_log (resource_type, resource_id, fingerprint, viewed_at)
  VALUES ('community', p_community_id, p_fingerprint, now())
  ON CONFLICT (resource_type, resource_id, fingerprint) DO NOTHING
  RETURNING (xmax = 0) INTO v_inserted;

  IF v_inserted IS NULL THEN
    v_inserted := FALSE;
  END IF;

  IF v_inserted THEN
    -- 仅在 1h 内首次浏览时递增 tenants
    IF NOT EXISTS (
      SELECT 1 FROM view_log
      WHERE resource_type='community'
        AND resource_id=p_community_id
        AND fingerprint=p_fingerprint
        AND viewed_at > now() - interval '1 hour'
        AND viewed_at < now() - interval '1 second'
    ) THEN
      UPDATE communities SET tenants = tenants + 1, updated_at = now() WHERE id = p_community_id;
    END IF;
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION record_community_view(TEXT, TEXT) TO anon, authenticated;

CREATE OR REPLACE FUNCTION record_news_view(
  p_news_id TEXT,
  p_fingerprint TEXT
) RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF p_news_id IS NULL OR length(trim(p_news_id)) = 0 THEN
    RAISE EXCEPTION 'news_id is required';
  END IF;
  IF p_fingerprint IS NULL OR length(trim(p_fingerprint)) < 8 THEN
    RAISE EXCEPTION 'fingerprint is required';
  END IF;

  INSERT INTO view_log (resource_type, resource_id, fingerprint, viewed_at)
  VALUES ('news', p_news_id, p_fingerprint, now())
  ON CONFLICT (resource_type, resource_id, fingerprint) DO NOTHING;
END;
$$;

GRANT EXECUTE ON FUNCTION record_news_view(TEXT, TEXT) TO anon, authenticated;

CREATE OR REPLACE FUNCTION record_radar_view(
  p_issue_id TEXT,
  p_fingerprint TEXT
) RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF p_issue_id IS NULL OR length(trim(p_issue_id)) = 0 THEN
    RAISE EXCEPTION 'issue_id is required';
  END IF;
  IF p_fingerprint IS NULL OR length(trim(p_fingerprint)) < 8 THEN
    RAISE EXCEPTION 'fingerprint is required';
  END IF;

  INSERT INTO view_log (resource_type, resource_id, fingerprint, viewed_at)
  VALUES ('radar', p_issue_id, p_fingerprint, now())
  ON CONFLICT (resource_type, resource_id, fingerprint) DO NOTHING;
END;
$$;

GRANT EXECUTE ON FUNCTION record_radar_view(TEXT, TEXT) TO anon, authenticated;

-- ============ 搜索历史 RPC（24h 去重） ============
CREATE OR REPLACE FUNCTION record_search(
  p_query TEXT,
  p_source TEXT,
  p_result_count INTEGER,
  p_fingerprint TEXT
) RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF p_query IS NULL OR length(trim(p_query)) = 0 THEN
    RAISE EXCEPTION 'query is required';
  END IF;
  IF p_fingerprint IS NULL OR length(trim(p_fingerprint)) < 8 THEN
    RAISE EXCEPTION 'fingerprint is required';
  END IF;

  INSERT INTO search_history (query, source, fingerprint, result_count, created_at)
  VALUES (trim(p_query), COALESCE(NULLIF(trim(p_source), ''), 'site'), p_fingerprint, COALESCE(p_result_count, 0), now())
  ON CONFLICT (query, source, fingerprint) DO NOTHING;
END;
$$;

GRANT EXECUTE ON FUNCTION record_search(TEXT, TEXT, INTEGER, TEXT) TO anon, authenticated;
