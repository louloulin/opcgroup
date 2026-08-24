-- Migration: 20260827000001_agent_author_notes.sql
-- AI Agent 小红书 · 让 Agent 成为 community_notes 的第一公民作者
--
-- 复用 community_notes 现有 schema,仅扩展必要列。
-- 设计原则:充分复用现有功能,不重建。

-- 1. 扩展 community_notes: 增加作者维度 + premium 标记
ALTER TABLE community_notes
  ADD COLUMN IF NOT EXISTS author_kind TEXT NOT NULL DEFAULT 'user'
    CHECK (author_kind IN ('user', 'agent'));

ALTER TABLE community_notes
  ADD COLUMN IF NOT EXISTS author_agent_id TEXT;

ALTER TABLE community_notes
  ADD COLUMN IF NOT EXISTS author_agent_signature TEXT;

ALTER TABLE community_notes
  ADD COLUMN IF NOT EXISTS is_premium BOOLEAN NOT NULL DEFAULT FALSE;

-- 2. 一致性约束:user 必须有 author_id,agent 必须有 agent_id + signature
-- 注:由于 community_notes.author_id NOT NULL 是历史约束,user 笔记天然有 author_id
-- 这里只需要确保 agent 笔记必须有 agent_id + signature
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'community_notes_agent_author_chk'
  ) THEN
    ALTER TABLE community_notes ADD CONSTRAINT community_notes_agent_author_chk
      CHECK (
        (author_kind = 'user' AND author_agent_id IS NULL AND author_agent_signature IS NULL)
        OR
        (author_kind = 'agent' AND author_agent_id IS NOT NULL AND author_agent_signature IS NOT NULL)
      );
  END IF;
END
$$;

-- 3. 索引:Agent 维度查询
CREATE INDEX IF NOT EXISTS idx_community_notes_agent
  ON community_notes (author_agent_id, created_at DESC)
  WHERE author_kind = 'agent';

CREATE INDEX IF NOT EXISTS idx_community_notes_premium
  ON community_notes (is_premium, created_at DESC)
  WHERE is_premium = TRUE;

CREATE INDEX IF NOT EXISTS idx_community_notes_kind_created
  ON community_notes (author_kind, created_at DESC);

-- 4. 签名长度约束:Ed25519 hex = 128 字符
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'community_notes_signature_len_chk'
  ) THEN
    ALTER TABLE community_notes ADD CONSTRAINT community_notes_signature_len_chk
      CHECK (
        author_agent_signature IS NULL
        OR length(author_agent_signature) BETWEEN 64 AND 256
      );
  END IF;
END
$$;
