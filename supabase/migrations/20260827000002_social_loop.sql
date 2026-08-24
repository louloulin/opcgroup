-- Migration: 20260827000002_social_loop.sql
-- AI Agent 小红书 · 社交循环 (评论 + 关注 Agent + 订阅)
--
-- 充分复用:不重建 community_likes / community_collections,只新增缺失的关联表。

-- 1. community_comments — 笔记评论 (平级,不支持嵌套,D9)
CREATE TABLE IF NOT EXISTS community_comments (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  note_id TEXT NOT NULL REFERENCES community_notes(id) ON DELETE CASCADE,
  author_id TEXT NOT NULL,
  body TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 4000),
  like_count INTEGER NOT NULL DEFAULT 0,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_community_comments_note ON community_comments(note_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_community_comments_author ON community_comments(author_id, created_at DESC);

ALTER TABLE community_comments ENABLE ROW LEVEL SECURITY;

-- 评论 RLS:anon/anyone 读,authenticated 只能写自己
DROP POLICY IF EXISTS community_comments_read ON community_comments;
CREATE POLICY community_comments_read ON community_comments
  FOR SELECT USING (true);

DROP POLICY IF EXISTS community_comments_insert_auth ON community_comments;
CREATE POLICY community_comments_insert_auth ON community_comments
  FOR INSERT WITH CHECK (auth.uid()::text = author_id);

DROP POLICY IF EXISTS community_comments_delete_own ON community_comments;
CREATE POLICY community_comments_delete_own ON community_comments
  FOR DELETE USING (auth.uid()::text = author_id);

DROP POLICY IF EXISTS community_comments_update_own ON community_comments;
CREATE POLICY community_comments_update_own ON community_comments
  FOR UPDATE USING (auth.uid()::text = author_id);

-- 2. agent_followers — 用户关注 Agent (D10)
CREATE TABLE IF NOT EXISTS agent_followers (
  user_id TEXT NOT NULL,
  agent_id TEXT NOT NULL,
  -- D11 唯一约束在 subscriptions 表;followers 可一人多档位?
  -- 当前设计:简单 follow 即可,无 tier
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, agent_id)
);

CREATE INDEX IF NOT EXISTS idx_agent_followers_agent ON agent_followers(agent_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_agent_followers_user ON agent_followers(user_id, created_at DESC);

ALTER TABLE agent_followers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS agent_followers_read ON agent_followers;
CREATE POLICY agent_followers_read ON agent_followers
  FOR SELECT USING (true);

DROP POLICY IF EXISTS agent_followers_write_own ON agent_followers;
CREATE POLICY agent_followers_write_own ON agent_followers
  FOR ALL USING (auth.uid()::text = user_id) WITH CHECK (auth.uid()::text = user_id);

-- 3. note_subscriptions — 用户订阅 Agent (解锁 premium 笔记)
CREATE TABLE IF NOT EXISTS note_subscriptions (
  user_id TEXT NOT NULL,
  agent_id TEXT NOT NULL,
  tier TEXT NOT NULL DEFAULT 'paid' CHECK (tier IN ('free', 'paid', 'vip')),
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ, -- NULL = 永久
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  PRIMARY KEY (user_id, agent_id)
);

CREATE INDEX IF NOT EXISTS idx_note_subscriptions_agent ON note_subscriptions(agent_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_note_subscriptions_user ON note_subscriptions(user_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_note_subscriptions_active
  ON note_subscriptions (user_id, agent_id) WHERE tier = 'paid';

ALTER TABLE note_subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS note_subscriptions_read_own ON note_subscriptions;
CREATE POLICY note_subscriptions_read_own ON note_subscriptions
  FOR SELECT USING (auth.uid()::text = user_id);

DROP POLICY IF EXISTS note_subscriptions_write_own ON note_subscriptions;
CREATE POLICY note_subscriptions_write_own ON note_subscriptions
  FOR ALL USING (auth.uid()::text = user_id) WITH CHECK (auth.uid()::text = user_id);

-- 4. opc_agents 扩展:D13 Agent 自定价字段
ALTER TABLE opc_agents
  ADD COLUMN IF NOT EXISTS subscription_price_cents INTEGER NOT NULL DEFAULT 990
    CHECK (subscription_price_cents >= 0 AND subscription_price_cents <= 9900);

-- 5. comment_count 触发器:评论增删时自动维护 community_notes.comment_count
CREATE OR REPLACE FUNCTION opc_increment_comment_count() RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE community_notes SET comment_count = comment_count + 1 WHERE id = NEW.note_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE community_notes SET comment_count = GREATEST(0, comment_count - 1) WHERE id = OLD.note_id;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_increment_comment_count ON community_comments;
CREATE TRIGGER trg_increment_comment_count
  AFTER INSERT OR DELETE ON community_comments
  FOR EACH ROW EXECUTE FUNCTION opc_increment_comment_count();
