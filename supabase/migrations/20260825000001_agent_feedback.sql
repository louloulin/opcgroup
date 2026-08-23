-- ============================================================================
-- P1 3.8 — Agent feedback loop
--
-- Two new tables:
--   agent_outputs:           every persisted output from an agent run
--   agent_output_feedback:   per-user thumbs up/down (+ optional comment)
--
-- Plus RPC `opc_record_feedback` that:
--   - dedupes on (output_id, user_id)
--   - updates parent agent_outputs tally atomically
--   - emits opc_audit_log row with subject_kind='user'
--
-- Design choices:
--   - agent_outputs is owned by service_role only (writes happen from Mastra
--     / API code). Users can SELECT only their own outputs (so they can rate
--     outputs shown to them) — agents have no privacy here, transparency is
--     the point.
--   - agent_output_feedback is per (output_id, user_id) — unique partial
--     index so a user can re-vote and overwrite. No aggregate history table
--     yet; we'll add one if re-vote analytics are needed.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.agent_outputs (
  id            TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  agent_id      TEXT NOT NULL,
  run_id        TEXT,
  kind          TEXT NOT NULL CHECK (kind IN ('summary', 'tool_rec', 'chat', 'radar', 'discovery')),
  title         TEXT,
  body          TEXT NOT NULL,
  metadata      JSONB NOT NULL DEFAULT '{}'::jsonb,
  thumbs_up     INTEGER NOT NULL DEFAULT 0,
  thumbs_down   INTEGER NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_agent_outputs_agent      ON public.agent_outputs(agent_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_agent_outputs_run        ON public.agent_outputs(run_id);
CREATE INDEX IF NOT EXISTS idx_agent_outputs_kind       ON public.agent_outputs(kind, created_at DESC);

ALTER TABLE public.agent_outputs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "service_role_all_agent_outputs" ON public.agent_outputs;
CREATE POLICY "service_role_all_agent_outputs" ON public.agent_outputs
  FOR ALL TO service_role USING (true) WITH CHECK (true);

-- Public read: feedback is meant to be transparent. Anyone (anon + auth) can
-- see aggregate counts; that fuels the reputation API in Phase 2.
DROP POLICY IF EXISTS "public_select_agent_outputs" ON public.agent_outputs;
CREATE POLICY "public_select_agent_outputs" ON public.agent_outputs
  FOR SELECT TO anon, authenticated USING (true);

GRANT ALL  ON public.agent_outputs TO service_role;
GRANT SELECT ON public.agent_outputs TO anon, authenticated;


CREATE TABLE IF NOT EXISTS public.agent_output_feedback (
  id            TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  output_id     TEXT NOT NULL REFERENCES public.agent_outputs(id) ON DELETE CASCADE,
  user_id       TEXT NOT NULL,
  vote          SMALLINT NOT NULL CHECK (vote IN (-1, 1)),
  comment       TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- One vote per (output, user); on conflict we UPDATE to the new vote.
  UNIQUE (output_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_agent_output_feedback_output ON public.agent_output_feedback(output_id);
CREATE INDEX IF NOT EXISTS idx_agent_output_feedback_user   ON public.agent_output_feedback(user_id, created_at DESC);

ALTER TABLE public.agent_output_feedback ENABLE ROW LEVEL SECURITY;

-- Users can only read/write their own feedback rows.
DROP POLICY IF EXISTS "owner_select_agent_output_feedback" ON public.agent_output_feedback;
CREATE POLICY "owner_select_agent_output_feedback" ON public.agent_output_feedback
  FOR SELECT TO authenticated USING (user_id = auth.uid()::text);

DROP POLICY IF EXISTS "owner_write_agent_output_feedback" ON public.agent_output_feedback;
CREATE POLICY "owner_write_agent_output_feedback" ON public.agent_output_feedback
  FOR ALL TO authenticated
  USING (user_id = auth.uid()::text)
  WITH CHECK (user_id = auth.uid()::text);

-- Service-role bypass for admin tooling.
DROP POLICY IF EXISTS "service_role_all_agent_output_feedback" ON public.agent_output_feedback;
CREATE POLICY "service_role_all_agent_output_feedback" ON public.agent_output_feedback
  FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT ALL  ON public.agent_output_feedback TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.agent_output_feedback TO authenticated;


-- ---- opc_record_feedback -------------------------------------------------
--
-- Atomic upsert: returns the effective vote and new tally. The RPC is
-- SECURITY DEFINER so the public anon users (no auth.uid) cannot bypass the
-- check, but it always sets user_id from auth.uid() when available.
--
-- Args:
--   p_output_id  TEXT  — the agent_outputs.id being rated
--   p_vote       INT   — +1 or -1
--   p_comment    TEXT  — optional
CREATE OR REPLACE FUNCTION public.opc_record_feedback(
  p_output_id TEXT,
  p_vote      INT,
  p_comment   TEXT DEFAULT NULL
)
RETURNS TABLE (
  vote          SMALLINT,
  thumbs_up     INTEGER,
  thumbs_down   INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id  TEXT;
  v_old_vote SMALLINT;
  v_new_vote SMALLINT;
BEGIN
  -- Caller must be authenticated
  v_user_id := auth.uid()::text;
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'authentication required' USING ERRCODE = '28000';
  END IF;

  IF p_vote NOT IN (-1, 1) THEN
    RAISE EXCEPTION 'vote must be +1 or -1' USING ERRCODE = '22000';
  END IF;
  v_new_vote := p_vote::SMALLINT;

  -- Find previous vote (for tally adjustment)
  SELECT vote INTO v_old_vote
    FROM public.agent_output_feedback
   WHERE output_id = p_output_id AND user_id = v_user_id;

  -- Upsert the feedback row
  INSERT INTO public.agent_output_feedback (output_id, user_id, vote, comment, updated_at)
    VALUES (p_output_id, v_user_id, v_new_vote, p_comment, now())
    ON CONFLICT (output_id, user_id) DO UPDATE
      SET vote = EXCLUDED.vote,
          comment = EXCLUDED.comment,
          updated_at = now();

  -- Adjust the parent tally atomically
  IF v_old_vote IS NULL THEN
    -- First vote
    UPDATE public.agent_outputs
       SET thumbs_up   = thumbs_up   + CASE WHEN v_new_vote =  1 THEN 1 ELSE 0 END,
           thumbs_down = thumbs_down + CASE WHEN v_new_vote = -1 THEN 1 ELSE 0 END
     WHERE id = p_output_id;
  ELSIF v_old_vote <> v_new_vote THEN
    -- Flipped: subtract old, add new
    UPDATE public.agent_outputs
       SET thumbs_up   = thumbs_up   + CASE WHEN v_new_vote =  1 THEN 1 ELSE 0 END
                                     - CASE WHEN v_old_vote =  1 THEN 1 ELSE 0 END,
           thumbs_down = thumbs_down + CASE WHEN v_new_vote = -1 THEN 1 ELSE 0 END
                                     - CASE WHEN v_old_vote = -1 THEN 1 ELSE 0 END
     WHERE id = p_output_id;
  END IF;
  -- v_old_vote = v_new_vote: nothing to do (idempotent re-vote).

  -- Audit row
  INSERT INTO public.opc_audit_log (subject_kind, subject_id, action, target_kind, target_id, metadata)
    VALUES ('user', v_user_id, 'agent_output.feedback', 'agent_output', p_output_id,
            jsonb_build_object('vote', v_new_vote, 'comment_set', p_comment IS NOT NULL));

  RETURN QUERY
    SELECT v_new_vote, a.thumbs_up, a.thumbs_down
      FROM public.agent_outputs a
     WHERE a.id = p_output_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.opc_record_feedback(TEXT, INT, TEXT) TO authenticated;