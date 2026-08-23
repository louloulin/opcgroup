-- OPC Group 初始数据库架构

-- ============ 社区表 ============
CREATE TABLE IF NOT EXISTS communities (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  city TEXT NOT NULL,
  province TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  tags TEXT[] NOT NULL DEFAULT '{}',
  price TEXT NOT NULL DEFAULT '',
  image TEXT,
  verified BOOLEAN NOT NULL DEFAULT false,
  established TEXT NOT NULL DEFAULT '',
  capacity INTEGER NOT NULL DEFAULT 0,
  tenants INTEGER NOT NULL DEFAULT 0,
  address TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============ 社区 FAQ 表 ============
CREATE TABLE IF NOT EXISTS community_faqs (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  community_id TEXT NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

-- ============ 产品广场表 ============
CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  image TEXT,
  author TEXT NOT NULL,
  likes INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============ 雷达刊期表 ============
CREATE TABLE IF NOT EXISTS radar_issues (
  id TEXT PRIMARY KEY,
  issue INTEGER NOT NULL UNIQUE,
  title TEXT NOT NULL,
  date TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============ 雷达条目表 ============
CREATE TABLE IF NOT EXISTS radar_items (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  issue_id TEXT NOT NULL REFERENCES radar_issues(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0
);

-- ============ 资讯表 ============
CREATE TABLE IF NOT EXISTS news (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  date TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============ 入驻申请表 ============
CREATE TABLE IF NOT EXISTS registrations (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT NOT NULL,
  identity_type TEXT NOT NULL,
  business_type TEXT NOT NULL,
  project_name TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============ 索引 ============
CREATE INDEX IF NOT EXISTS idx_communities_city ON communities(city);
CREATE INDEX IF NOT EXISTS idx_communities_verified ON communities(verified);
CREATE INDEX IF NOT EXISTS idx_community_faqs_community_id ON community_faqs(community_id);
CREATE INDEX IF NOT EXISTS idx_products_author ON products(author);
CREATE INDEX IF NOT EXISTS idx_radar_items_issue_id ON radar_items(issue_id);
CREATE INDEX IF NOT EXISTS idx_news_category ON news(category);
CREATE INDEX IF NOT EXISTS idx_news_date ON news(date desc);
CREATE INDEX IF NOT EXISTS idx_registrations_status ON registrations(status);

-- ============ RLS 策略 ============
ALTER TABLE communities ENABLE ROW LEVEL SECURITY;
ALTER TABLE community_faqs ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE radar_issues ENABLE ROW LEVEL SECURITY;
ALTER TABLE radar_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE news ENABLE ROW LEVEL SECURITY;
ALTER TABLE registrations ENABLE ROW LEVEL SECURITY;

-- 公开读取策略
DROP POLICY IF EXISTS "Public read communities" ON communities;
DROP POLICY IF EXISTS "Public read community_faqs" ON community_faqs;
DROP POLICY IF EXISTS "Public read products" ON products;
DROP POLICY IF EXISTS "Public read radar_issues" ON radar_issues;
DROP POLICY IF EXISTS "Public read radar_items" ON radar_items;
DROP POLICY IF EXISTS "Public read news" ON news;
DROP POLICY IF EXISTS "Anyone can insert registrations" ON registrations;

CREATE POLICY "Public read communities" ON communities FOR SELECT USING (true);
CREATE POLICY "Public read community_faqs" ON community_faqs FOR SELECT USING (true);
CREATE POLICY "Public read products" ON products FOR SELECT USING (true);
CREATE POLICY "Public read radar_issues" ON radar_issues FOR SELECT USING (true);
CREATE POLICY "Public read radar_items" ON radar_items FOR SELECT USING (true);
CREATE POLICY "Public read news" ON news FOR SELECT USING (true);
CREATE POLICY "Anyone can insert registrations" ON registrations FOR INSERT WITH CHECK (true);
