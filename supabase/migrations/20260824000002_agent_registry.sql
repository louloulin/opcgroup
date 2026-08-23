-- Hotfix: Agent registry tables (Q-03)
--
-- The 2026-08-23 audit found that Mastra agents lived only in Node memory; the
-- DB had no record of which agents existed, who owned them, or how often they
-- ran. This change persists the agent registry, run log, and reputation.
--
-- The `opc_*` prefix avoids collision with existing `agent_runs` (used by the
-- orchestrator for source-dedup bookkeeping) and `audit_log` (used by Supabase
-- Auth) which have incompatible schemas.
--
-- Three narrow tables (mirrors the Supabase Auth split between
-- `auth.users` and `auth.identities`):
--   * opc_agents            -- registry (one row per Mastra agent)
--   * opc_agent_runs        -- append log of every chat/delegate invocation
--   * opc_agent_reputation  -- materialised counters + score
--
-- Plus two RPCs (`opc_register_agent`, `opc_record_agent_run`) called from
-- `/api/agents/[id]/chat` to lazily register and log runs.

CREATE TABLE IF NOT EXISTS public.opc_agents (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug            TEXT UNIQUE NOT NULL,
  display_name    TEXT NOT NULL,
  owner_user_id   UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  capabilities    TEXT[] NOT NULL DEFAULT '{}'::text[],
  status          TEXT NOT NULL DEFAULT 'active'
                  CHECK (status IN ('active', 'disabled')),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_opc_agents_status ON public.opc_agents(status);
CREATE INDEX IF NOT EXISTS idx_opc_agents_owner ON public.opc_agents(owner_user_id);

ALTER TABLE public.opc_agents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anyone_reads_active_opc_agents" ON public.opc_agents;
CREATE POLICY "anyone_reads_active_opc_agents" ON public.opc_agents
  FOR SELECT TO anon, authenticated USING (status = 'active');

DROP POLICY IF EXISTS "owner_writes_opc_agent" ON public.opc_agents;
CREATE POLICY "owner_writes_opc_agent" ON public.opc_agents
  FOR ALL TO authenticated
  USING (owner_user_id = auth.uid())
  WITH CHECK (owner_user_id = auth.uid());

DROP POLICY IF EXISTS "service_role_all_opc_agents" ON public.opc_agents;
CREATE POLICY "service_role_all_opc_agents" ON public.opc_agents
  FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT SELECT ON public.opc_agents TO anon, authenticated;
GRANT INSERT, UPDATE ON public.opc_agents TO authenticated;
GRANT ALL ON public.opc_agents TO service_role;

-- ---- opc_agent_runs ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.opc_agent_runs (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id        UUID NOT NULL REFERENCES public.opc_agents(id) ON DELETE CASCADE,
  trigger_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  prompt          TEXT,
  output          TEXT,
  tokens_in       INTEGER,
  tokens_out      INTEGER,
  status          TEXT NOT NULL DEFAULT 'running'
                  CHECK (status IN ('running', 'ok', 'error', 'timeout')),
  error_message   TEXT,
  started_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at     TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_opc_agent_runs_agent ON public.opc_agent_runs(agent_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_opc_agent_runs_trigger ON public.opc_agent_runs(trigger_user_id);
CREATE INDEX IF NOT EXISTS idx_opc_agent_runs_status ON public.opc_agent_runs(status, started_at DESC);

ALTER TABLE public.opc_agent_runs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "owner_reads_opc_agent_runs" ON public.opc_agent_runs;
CREATE POLICY "owner_reads_opc_agent_runs" ON public.opc_agent_runs
  FOR SELECT TO authenticated
  USING (trigger_user_id = auth.uid()
         OR (status = 'ok' AND EXISTS (
           SELECT 1 FROM public.opc_agents a
           WHERE a.id = opc_agent_runs.agent_id AND a.status = 'active'
         )));

DROP POLICY IF EXISTS "service_role_all_opc_agent_runs" ON public.opc_agent_runs;
CREATE POLICY "service_role_all_opc_agent_runs" ON public.opc_agent_runs
  FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT SELECT ON public.opc_agent_runs TO authenticated;
GRANT ALL ON public.opc_agent_runs TO service_role;

-- ---- opc_agent_reputation ------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.opc_agent_reputation (
  agent_id        UUID PRIMARY KEY REFERENCES public.opc_agents(id) ON DELETE CASCADE,
  completed_runs  INTEGER NOT NULL DEFAULT 0,
  failed_runs     INTEGER NOT NULL DEFAULT 0,
  thumbs_up       INTEGER NOT NULL DEFAULT 0,
  thumbs_down     INTEGER NOT NULL DEFAULT 0,
  last_30d_runs   INTEGER NOT NULL DEFAULT 0,
  score           NUMERIC(4,2) GENERATED ALWAYS AS
                  (CASE WHEN (thumbs_up + thumbs_down) = 0 THEN NULL
                        ELSE ROUND((thumbs_up::numeric / (thumbs_up + thumbs_down)) * 5, 2)
                  END) STORED,
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.opc_agent_reputation ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anyone_reads_opc_agent_reputation" ON public.opc_agent_reputation;
CREATE POLICY "anyone_reads_opc_agent_reputation" ON public.opc_agent_reputation
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "service_role_all_opc_agent_reputation" ON public.opc_agent_reputation;
CREATE POLICY "service_role_all_opc_agent_reputation" ON public.opc_agent_reputation
  FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT SELECT ON public.opc_agent_reputation TO anon, authenticated;
GRANT ALL ON public.opc_agent_reputation TO service_role;

-- ---- Triggers ------------------------------------------------------------------

-- Auto-create reputation row when an agent is registered
CREATE OR REPLACE FUNCTION public.opc_ensure_agent_reputation()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.opc_agent_reputation (agent_id) VALUES (NEW.id)
  ON CONFLICT (agent_id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_opc_agents_ensure_reputation ON public.opc_agents;
CREATE TRIGGER trg_opc_agents_ensure_reputation
  AFTER INSERT ON public.opc_agents
  FOR EACH ROW EXECUTE FUNCTION public.opc_ensure_agent_reputation();

-- Increment reputation counters when a run finishes
CREATE OR REPLACE FUNCTION public.opc_update_agent_reputation()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status IN ('ok', 'error', 'timeout') AND OLD.status = 'running' THEN
    UPDATE public.opc_agent_reputation
       SET completed_runs = completed_runs + CASE WHEN NEW.status = 'ok' THEN 1 ELSE 0 END,
           failed_runs    = failed_runs    + CASE WHEN NEW.status <> 'ok' THEN 1 ELSE 0 END,
           updated_at     = now()
     WHERE agent_id = NEW.agent_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_opc_agent_runs_update_reputation ON public.opc_agent_runs;
CREATE TRIGGER trg_opc_agent_runs_update_reputation
  AFTER UPDATE OF status ON public.opc_agent_runs
  FOR EACH ROW EXECUTE FUNCTION public.opc_update_agent_reputation();

-- ---- RPCs ----------------------------------------------------------------------

-- Lazy register an agent by slug; idempotent.
CREATE OR REPLACE FUNCTION public.opc_register_agent(
  p_slug TEXT,
  p_display_name TEXT,
  p_owner_user_id UUID DEFAULT NULL,
  p_capabilities TEXT[] DEFAULT '{}'::text[]
) RETURNS public.opc_agents
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  result public.opc_agents;
BEGIN
  INSERT INTO public.opc_agents (slug, display_name, owner_user_id, capabilities)
  VALUES (p_slug, p_display_name, p_owner_user_id, p_capabilities)
  ON CONFLICT (slug) DO UPDATE
    SET display_name = EXCLUDED.display_name,
        capabilities = EXCLUDED.capabilities,
        updated_at   = now()
  RETURNING * INTO result;

  RETURN result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.opc_register_agent(TEXT, TEXT, UUID, TEXT[]) TO service_role;

-- Record a finished agent run. Returns the inserted row.
CREATE OR REPLACE FUNCTION public.opc_record_agent_run(
  p_agent_id UUID,
  p_trigger_user_id UUID,
  p_prompt TEXT,
  p_output TEXT,
  p_tokens_in INTEGER,
  p_tokens_out INTEGER,
  p_status TEXT,
  p_error_message TEXT DEFAULT NULL
) RETURNS public.opc_agent_runs
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  result public.opc_agent_runs;
BEGIN
  INSERT INTO public.opc_agent_runs (
    agent_id, trigger_user_id, prompt, output,
    tokens_in, tokens_out, status, error_message, finished_at
  )
  VALUES (
    p_agent_id, p_trigger_user_id, p_prompt, p_output,
    p_tokens_in, p_tokens_out, p_status, p_error_message, now()
  )
  RETURNING * INTO result;

  RETURN result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.opc_record_agent_run(UUID, UUID, TEXT, TEXT, INTEGER, INTEGER, TEXT, TEXT) TO service_role;

-- ---- opc_audit_log -------------------------------------------------------------
--
-- Append-only audit trail with subject_kind polymorphism (user | agent | system).
-- Separate from auth.audit_log (different schema, different lifecycle).

CREATE TABLE IF NOT EXISTS public.opc_audit_log (
  id              BIGSERIAL PRIMARY KEY,
  occurred_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  subject_kind    TEXT NOT NULL CHECK (subject_kind IN ('user', 'agent', 'system')),
  subject_id      TEXT NOT NULL,
  action          TEXT NOT NULL,
  target_kind     TEXT,
  target_id       TEXT,
  metadata        JSONB NOT NULL DEFAULT '{}'::jsonb,
  ip              INET,
  user_agent      TEXT
);

CREATE INDEX IF NOT EXISTS idx_opc_audit_log_occurred ON public.opc_audit_log(occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_opc_audit_log_subject ON public.opc_audit_log(subject_kind, subject_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_opc_audit_log_action ON public.opc_audit_log(action, occurred_at DESC);

ALTER TABLE public.opc_audit_log ENABLE ROW LEVEL SECURITY;

-- No end-user SELECT: only service_role reads audit history
DROP POLICY IF EXISTS "service_role_all_opc_audit_log" ON public.opc_audit_log;
CREATE POLICY "service_role_all_opc_audit_log" ON public.opc_audit_log
  FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT ALL ON public.opc_audit_log TO service_role;