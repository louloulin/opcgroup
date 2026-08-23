-- Hotfix: chat_history RLS tightening (Q-04)
--
-- The 2026-08-23 audit flagged that `chat_history` had a `public_read` policy
-- granting every authenticated user SELECT on all rows. While the table was
-- originally intended for dashboard / eval sampling via service_role, the
-- public-read policy let any logged-in user dump other users' conversations.
--
-- Fix:
--   1. Add a `user_id uuid` column (nullable for legacy rows).
--   2. Drop the `public_read_chat_history` SELECT policy.
--   3. Add owner-scoped SELECT / INSERT policies keyed on `user_id`.
--   4. Keep service_role full-access (eval scripts + admin dashboards).
--
-- Backwards compat:
--   - Legacy rows with `user_id IS NULL` become unreadable to end users but
--     remain visible to service_role. Eval scripts use service-role so they
--     are unaffected.
--   - Write sites in /api/chat and /api/chat-v2 are updated in the same change
--     to set `user_id = auth.uid()`.

ALTER TABLE chat_history ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id);

CREATE INDEX IF NOT EXISTS idx_chat_history_user ON chat_history(user_id, created_at DESC);

DROP POLICY IF EXISTS "public_read_chat_history" ON chat_history;
DROP POLICY IF EXISTS "service_role_all_chat_history" ON chat_history;

-- service_role keeps full access (orchestrator, eval scripts, admin dashboard)
CREATE POLICY "service_role_all_chat_history" ON chat_history
  FOR ALL TO service_role USING (true) WITH CHECK (true);

-- Owner-scoped SELECT
DROP POLICY IF EXISTS "owner_read_chat_history" ON chat_history;
CREATE POLICY "owner_read_chat_history" ON chat_history
  FOR SELECT TO authenticated USING (user_id = auth.uid());

-- Owner-scoped INSERT (WITH CHECK enforces user_id matches caller)
DROP POLICY IF EXISTS "owner_write_chat_history" ON chat_history;
CREATE POLICY "owner_write_chat_history" ON chat_history
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

-- Revoke the broad grants; only service_role retains ALL
REVOKE SELECT ON chat_history FROM anon;
REVOKE SELECT ON chat_history FROM authenticated;
GRANT SELECT, INSERT ON chat_history TO authenticated;
GRANT ALL ON chat_history TO service_role;