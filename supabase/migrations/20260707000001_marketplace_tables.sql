-- OPC Group: Marketplace MVP tables (release0.1)
--
-- Pairs with §20 architecture in `opc-group/docs/analysis/2026-07-07-release0.1-strategic-analysis.md`.
-- Implements the 5-core-tables for the marketplace MVP (listings/quotes/orders/escrow/reviews)
-- plus the first 5 community tables (notes/follows/topics/likes/collections).
--
-- Total new tables: 10 (8 marketplace/community + 2 trust/notifications).
-- Migration is idempotent: safe to re-run.

-- ============================================================================
-- PART 1 · MARKETPLACE CORE (5 tables)
-- ============================================================================

-- 1. marketplace_listings — buyer demand OR seller offering
CREATE TABLE IF NOT EXISTS marketplace_listings (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  kind TEXT NOT NULL CHECK (kind IN ('demand', 'service')),
  author_id TEXT,                       -- nullable for anon demand
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  budget_cents INTEGER NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'CNY',
  category TEXT,                        -- free text for MVP (taxonomy later)
  tags TEXT[] NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'closed', 'in_progress', 'completed', 'cancelled')),
  agent_required BOOLEAN NOT NULL DEFAULT false,
  human_required BOOLEAN NOT NULL DEFAULT false,
  deadline TIMESTAMPTZ,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_marketplace_listings_status ON marketplace_listings(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_marketplace_listings_kind ON marketplace_listings(kind, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_marketplace_listings_author ON marketplace_listings(author_id);
CREATE INDEX IF NOT EXISTS idx_marketplace_listings_tags ON marketplace_listings USING GIN(tags);

-- 2. marketplace_quotes — seller/agent proposals against a listing
CREATE TABLE IF NOT EXISTS marketplace_quotes (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  listing_id TEXT NOT NULL REFERENCES marketplace_listings(id) ON DELETE CASCADE,
  bidder_id TEXT,                       -- user id OR agent id
  bidder_kind TEXT NOT NULL DEFAULT 'human'
    CHECK (bidder_kind IN ('human', 'agent', 'hybrid')),
  agent_id TEXT,                        -- if bidder_kind != 'human'
  price_cents INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'CNY',
  delivery_days INTEGER NOT NULL DEFAULT 7,
  proposal TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'accepted', 'rejected', 'expired')),
  auto_generated BOOLEAN NOT NULL DEFAULT false,
  trust_score NUMERIC(3,2) NOT NULL DEFAULT 0.00,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_marketplace_quotes_listing ON marketplace_quotes(listing_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_marketplace_quotes_bidder ON marketplace_quotes(bidder_id);
CREATE INDEX IF NOT EXISTS idx_marketplace_quotes_agent ON marketplace_quotes(agent_id);

-- 3. marketplace_orders — accepted quotes become orders
CREATE TABLE IF NOT EXISTS marketplace_orders (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  listing_id TEXT NOT NULL REFERENCES marketplace_listings(id) ON DELETE RESTRICT,
  quote_id TEXT NOT NULL REFERENCES marketplace_quotes(id) ON DELETE RESTRICT,
  buyer_id TEXT NOT NULL,
  seller_id TEXT NOT NULL,
  agent_id TEXT,
  amount_cents INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'CNY',
  platform_fee_cents INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending_payment'
    CHECK (status IN ('pending_payment', 'paid', 'in_progress', 'delivered', 'completed', 'cancelled', 'refunded', 'disputed')),
  escrow_id TEXT,
  delivery_url TEXT,
  notes TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_marketplace_orders_buyer ON marketplace_orders(buyer_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_marketplace_orders_seller ON marketplace_orders(seller_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_marketplace_orders_status ON marketplace_orders(status, created_at DESC);

-- 4. marketplace_escrow — funds holding & release
CREATE TABLE IF NOT EXISTS marketplace_escrow (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  order_id TEXT NOT NULL UNIQUE REFERENCES marketplace_orders(id) ON DELETE CASCADE,
  amount_cents INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'CNY',
  status TEXT NOT NULL DEFAULT 'held'
    CHECK (status IN ('held', 'released', 'refunded', 'partial_released')),
  held_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  released_at TIMESTAMPTZ,
  refunded_at TIMESTAMPTZ,
  release_reason TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_marketplace_escrow_status ON marketplace_escrow(status);

-- 5. marketplace_reviews — post-completion ratings
CREATE TABLE IF NOT EXISTS marketplace_reviews (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  order_id TEXT NOT NULL UNIQUE REFERENCES marketplace_orders(id) ON DELETE CASCADE,
  reviewer_id TEXT NOT NULL,
  reviewee_id TEXT NOT NULL,
  reviewee_kind TEXT NOT NULL CHECK (reviewee_kind IN ('human', 'agent')),
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  title TEXT,
  body TEXT,
  helpful_count INTEGER NOT NULL DEFAULT 0,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_marketplace_reviews_reviewee ON marketplace_reviews(reviewee_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_marketplace_reviews_rating ON marketplace_reviews(rating);

-- ============================================================================
-- PART 2 · COMMUNITY CORE (5 tables)
-- ============================================================================

-- 6. community_notes — xiaohongshu-style posts
CREATE TABLE IF NOT EXISTS community_notes (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  author_id TEXT NOT NULL,
  title TEXT,
  body TEXT NOT NULL,
  images TEXT[] NOT NULL DEFAULT '{}',
  cover_image TEXT,
  topic TEXT,
  tags TEXT[] NOT NULL DEFAULT '{}',
  visibility TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'followers', 'private')),
  like_count INTEGER NOT NULL DEFAULT 0,
  collect_count INTEGER NOT NULL DEFAULT 0,
  comment_count INTEGER NOT NULL DEFAULT 0,
  view_count INTEGER NOT NULL DEFAULT 0,
  ai_summary TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_community_notes_created ON community_notes(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_community_notes_author ON community_notes(author_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_community_notes_topic ON community_notes(topic, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_community_notes_tags ON community_notes USING GIN(tags);

-- 7. community_follows — follow graph
CREATE TABLE IF NOT EXISTS community_follows (
  follower_id TEXT NOT NULL,
  followee_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (follower_id, followee_id)
);

CREATE INDEX IF NOT EXISTS idx_community_follows_followee ON community_follows(followee_id);

-- 8. community_topics — hashtags / categories
CREATE TABLE IF NOT EXISTS community_topics (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  cover_image TEXT,
  note_count INTEGER NOT NULL DEFAULT 0,
  follower_count INTEGER NOT NULL DEFAULT 0,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_community_topics_slug ON community_topics(slug);

-- 9. community_likes
CREATE TABLE IF NOT EXISTS community_likes (
  user_id TEXT NOT NULL,
  note_id TEXT NOT NULL REFERENCES community_notes(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, note_id)
);

CREATE INDEX IF NOT EXISTS idx_community_likes_note ON community_likes(note_id);

-- 10. community_collections — bookmarks
CREATE TABLE IF NOT EXISTS community_collections (
  user_id TEXT NOT NULL,
  note_id TEXT NOT NULL REFERENCES community_notes(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, note_id)
);

CREATE INDEX IF NOT EXISTS idx_community_collections_note ON community_collections(note_id);

-- ============================================================================
-- PART 3 · SUPPORTING (3 tables)
-- ============================================================================

-- 11. trust_scores — running trust per (user|agent)
CREATE TABLE IF NOT EXISTS trust_scores (
  subject_id TEXT PRIMARY KEY,
  subject_kind TEXT NOT NULL CHECK (subject_kind IN ('user', 'agent')),
  score NUMERIC(3,2) NOT NULL DEFAULT 0.00,
  order_count INTEGER NOT NULL DEFAULT 0,
  review_count INTEGER NOT NULL DEFAULT 0,
  avg_rating NUMERIC(3,2) NOT NULL DEFAULT 0.00,
  last_calculated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 12. notifications — realtime + email
CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT,
  link TEXT,
  read_at TIMESTAMPTZ,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, read_at, created_at DESC);

-- 13. categories — taxonomy
CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  parent_id TEXT REFERENCES categories(id) ON DELETE CASCADE,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  icon TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_categories_parent ON categories(parent_id, sort_order);

-- ============================================================================
-- PART 4 · RLS POLICIES (service_role full + public read)
-- ============================================================================

ALTER TABLE marketplace_listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE marketplace_quotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE marketplace_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE marketplace_escrow ENABLE ROW LEVEL SECURITY;
ALTER TABLE marketplace_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE community_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE community_follows ENABLE ROW LEVEL SECURITY;
ALTER TABLE community_topics ENABLE ROW LEVEL SECURITY;
ALTER TABLE community_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE community_collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE trust_scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;

-- Generic helper: enable service_role + anon read
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'marketplace_listings','marketplace_quotes','marketplace_orders',
    'marketplace_escrow','marketplace_reviews',
    'community_notes','community_follows','community_topics',
    'community_likes','community_collections',
    'trust_scores','notifications','categories'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', 'service_role_all_' || t, t);
    EXECUTE format('CREATE POLICY %I ON %I FOR ALL TO service_role USING (true) WITH CHECK (true)', 'service_role_all_' || t, t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', 'public_read_' || t, t);
    EXECUTE format('CREATE POLICY %I ON %I FOR SELECT USING (true)', 'public_read_' || t, t);
    EXECUTE format('GRANT ALL ON %I TO service_role', t);
    EXECUTE format('GRANT SELECT ON %I TO anon', t);
    EXECUTE format('GRANT SELECT ON %I TO authenticated', t);
  END LOOP;
END $$;
