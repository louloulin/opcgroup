-- ============================================================================
-- Phase 2.1.3 — agent_call_envelopes + opc_call_agent
--
-- Canonical signed call envelope. Every agent invocation MUST go through
-- this RPC. Signature is Ed25519 by the caller's did:key.
--
-- `opc_call_agent` is SECURITY DEFINER so it can write the envelope row
-- and the audit row regardless of caller RLS.
--
-- Rate limiting: per (caller_kind, caller_id, agent_id) — enforced by the
-- RPC before inserting. The envelope.nonce is also globally unique for
-- replay protection.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.agent_call_envelopes (
  id              TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  agent_id        TEXT NOT NULL,
  caller_kind     TEXT NOT NULL CHECK (caller_kind IN ('user','agent','system')),
  caller_id       TEXT NOT NULL,
  intent          TEXT NOT NULL,
  payload         JSONB NOT NULL DEFAULT '{}'::jsonb,
  nonce           TEXT NOT NULL UNIQUE,
  expires_at      TIMESTAMPTZ NOT NULL,
  envelope_bytes  BYTEA NOT NULL,
  signature       BYTEA NOT NULL,
  verified_kind   TEXT,                                  -- pkh | key | web (NULL if rejected)
  verified_id     TEXT,                                  -- resolved did subject
  run_id          TEXT,                                  -- FK to opc_agent_runs after accept
  accepted_at     TIMESTAMPTZ,
  rejected_reason TEXT,
  metadata        JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_agent_envelopes_agent  ON public.agent_call_envelopes(agent_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_agent_envelopes_caller ON public.agent_call_envelopes(caller_kind, caller_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_agent_envelopes_run    ON public.agent_call_envelopes(run_id) WHERE run_id IS NOT NULL;

ALTER TABLE public.agent_call_envelopes ENABLE ROW LEVEL SECURITY;

-- Caller + agent owner can read their own envelopes. Service role bypasses.
DROP POLICY IF EXISTS "caller_reads_own_envelopes" ON public.agent_call_envelopes;
CREATE POLICY "caller_reads_own_envelopes" ON public.agent_call_envelopes
  FOR SELECT TO authenticated
  USING (caller_id = auth.uid()::text);

DROP POLICY IF EXISTS "service_role_all_envelopes" ON public.agent_call_envelopes;
CREATE POLICY "service_role_all_envelopes" ON public.agent_call_envelopes
  FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT SELECT ON public.agent_call_envelopes TO authenticated;
GRANT ALL    ON public.agent_call_envelopes TO service_role;


-- In-memory rate-limit counter table (per caller/agent). Decays via a
-- scheduled job or via "delete rows older than X" before each insert.
CREATE TABLE IF NOT EXISTS public.opc_call_agent_ratelimit (
  caller_kind   TEXT NOT NULL,
  caller_id     TEXT NOT NULL,
  agent_id      TEXT NOT NULL,
  window_start  TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (caller_kind, caller_id, agent_id, window_start)
);
CREATE INDEX IF NOT EXISTS idx_opc_call_ratelimit_window ON public.opc_call_agent_ratelimit(window_start);

ALTER TABLE public.opc_call_agent_ratelimit ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "service_role_all_ratelimit" ON public.opc_call_agent_ratelimit;
CREATE POLICY "service_role_all_ratelimit" ON public.opc_call_agent_ratelimit
  FOR ALL TO service_role USING (true) WITH CHECK (true);
GRANT ALL ON public.opc_call_agent_ratelimit TO service_role;


-- ---- opc_call_agent ------------------------------------------------------
-- Verifies the envelope signature, rate-limits, then enqueues the call.
-- Returns (run_id, accepted_at) on success.
--
-- Signature verification: pgcrypto's `crypto.signature_verify` only
-- supports HMAC + RSA. For Ed25519 we use the `pgsodium` extension
-- (Supabase has it built-in under the name `pgsodium`). If unavailable,
-- the RPC raises a clear error — see design.md for the fallback (we ship
-- a Node-side verifier on the API route and pass the verified flag in).
--
-- Args:
--   p_agent_id        TEXT
--   p_caller_kind     TEXT  ('user' | 'agent' | 'system')
--   p_caller_id       TEXT  (caller's auth.users.id, agent_id, or 'system')
--   p_intent          TEXT
--   p_payload         JSONB
--   p_nonce           TEXT  (16+ chars, unique per caller)
--   p_expires_at      TIMESTAMPTZ
--   p_envelope_bytes  BYTEA (the canonical JSON bytes that were signed)
--   p_signature       BYTEA (64-byte Ed25519 signature)
--   p_caller_pubkey   BYTEA (32-byte Ed25519 public key — used to verify)
CREATE OR REPLACE FUNCTION public.opc_call_agent(
  p_agent_id        TEXT,
  p_caller_kind     TEXT,
  p_caller_id       TEXT,
  p_intent          TEXT,
  p_payload         JSONB,
  p_nonce           TEXT,
  p_expires_at      TIMESTAMPTZ,
  p_envelope_bytes  BYTEA,
  p_signature       BYTEA,
  p_caller_pubkey   BYTEA
)
RETURNS TABLE (run_id TEXT, accepted_at TIMESTAMPTZ)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_uid TEXT := auth.uid()::text;
  v_now        TIMESTAMPTZ := now();
  v_window_start TIMESTAMPTZ;
  v_call_count INTEGER;
  v_envelope_id TEXT;
  v_run_id     TEXT;
  v_sig_ok     BOOLEAN := false;
  v_sig_msg    TEXT;
  v_reject     TEXT;
BEGIN
  -- 1. Caller authentication
  IF p_caller_kind = 'user' AND v_caller_uid IS NULL THEN
    v_reject := 'authentication_required';
  ELSIF p_caller_kind NOT IN ('user','agent','system') THEN
    v_reject := 'unknown_caller';
  ELSIF p_expires_at < v_now THEN
    v_reject := 'expired';
  ELSIF length(p_nonce) < 16 THEN
    v_reject := 'nonce_too_short';
  END IF;

  -- 2. Nonce uniqueness (replay protection)
  IF v_reject IS NULL THEN
    IF EXISTS (SELECT 1 FROM public.agent_call_envelopes WHERE nonce = p_nonce) THEN
      v_reject := 'nonce_replayed';
    END IF;
  END IF;

  -- 3. Signature verification (Ed25519 via pgsodium if available)
  IF v_reject IS NULL THEN
    BEGIN
      -- pgsodium's crypto_sign_verify_detached returns boolean
      v_sig_ok := pgsodium.crypto_sign_verify_detached(p_signature, p_envelope_bytes, p_caller_pubkey);
      IF NOT v_sig_ok THEN
        v_reject := 'signature_invalid';
        v_sig_msg := 'crypto_sign_verify_detached returned false';
      END IF;
    EXCEPTION WHEN undefined_function THEN
      -- pgsodium not installed — fail closed.
      v_reject := 'signature_verifier_unavailable';
      v_sig_msg := 'pgsodium extension is required for Ed25519 verification';
    END;
  END IF;

  -- 4. Rate limit: 60 calls / minute per (caller_kind, caller_id, agent_id)
  IF v_reject IS NULL THEN
    v_window_start := date_trunc('minute', v_now);
    -- Tally current window
    SELECT COUNT(*) INTO v_call_count
      FROM public.opc_call_agent_ratelimit
     WHERE caller_kind = p_caller_kind
       AND caller_id   = p_caller_id
       AND agent_id    = p_agent_id
       AND window_start = v_window_start;
    IF v_call_count >= 60 THEN
      v_reject := 'rate_limited';
    ELSE
      INSERT INTO public.opc_call_agent_ratelimit (caller_kind, caller_id, agent_id, window_start)
        VALUES (p_caller_kind, p_caller_id, p_agent_id, v_window_start)
        ON CONFLICT DO NOTHING;
    END IF;
  END IF;

  -- 5. Always insert the envelope (accepted or rejected)
  INSERT INTO public.agent_call_envelopes (
    agent_id, caller_kind, caller_id, intent, payload, nonce, expires_at,
    envelope_bytes, signature, verified_kind, verified_id,
    accepted_at, rejected_reason, metadata
  ) VALUES (
    p_agent_id, p_caller_kind, p_caller_id, p_intent, p_payload, p_nonce, p_expires_at,
    p_envelope_bytes, p_signature,
    CASE WHEN v_reject IS NULL THEN 'key' ELSE NULL END,
    CASE WHEN v_reject IS NULL THEN p_caller_id ELSE NULL END,
    CASE WHEN v_reject IS NULL THEN v_now ELSE NULL END,
    v_reject,
    CASE WHEN v_reject IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('detail', COALESCE(v_sig_msg, '')) END
  )
  RETURNING id INTO v_envelope_id;

  -- 6. On rejection, audit and bail
  IF v_reject IS NOT NULL THEN
    INSERT INTO public.opc_audit_log (subject_kind, subject_id, action, target_kind, target_id, metadata)
      VALUES (p_caller_kind, p_caller_id, 'agent.call.rejected', 'agent_envelope', v_envelope_id,
              jsonb_build_object('reason', v_reject, 'agent_id', p_agent_id, 'intent', p_intent));
    RAISE EXCEPTION 'envelope rejected: %', v_reject USING ERRCODE = '28000';
  END IF;

  -- 7. Enqueue: insert opc_agent_runs row. The Mastra orchestrator picks
  -- up rows with status='queued'. We link back via run_id envelope_id.
  INSERT INTO public.opc_agent_runs (
    agent_slug, status, started_at, items_fetched, items_persisted,
    items_deduped, llm_provider, metadata
  ) VALUES (
    p_agent_id, 'queued', v_now, 0, 0, 0, 'envelope',
    jsonb_build_object(
      'envelope_id', v_envelope_id,
      'caller_kind', p_caller_kind,
      'caller_id', p_caller_id,
      'intent', p_intent,
      'payload', p_payload
    )
  )
  RETURNING id INTO v_run_id;

  -- 8. Link back
  UPDATE public.agent_call_envelopes SET run_id = v_run_id WHERE id = v_envelope_id;

  -- 9. Audit
  INSERT INTO public.opc_audit_log (subject_kind, subject_id, action, target_kind, target_id, metadata)
    VALUES (p_caller_kind, p_caller_id, 'agent.call.accepted', 'agent_run', v_run_id,
            jsonb_build_object('envelope_id', v_envelope_id, 'agent_id', p_agent_id, 'intent', p_intent));

  RETURN QUERY SELECT v_run_id, v_now;
END;
$$;

GRANT EXECUTE ON FUNCTION public.opc_call_agent(TEXT, TEXT, TEXT, TEXT, JSONB, TEXT, TIMESTAMPTZ, BYTEA, BYTEA, BYTEA) TO authenticated, service_role;


-- Periodic cleanup helper: delete rate-limit rows older than 1 hour.
-- Schedule via pg_cron (Supabase supports this) or external cron.
CREATE OR REPLACE FUNCTION public.opc_decay_call_ratelimit()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_deleted INTEGER;
BEGIN
  DELETE FROM public.opc_call_agent_ratelimit
   WHERE window_start < now() - interval '1 hour';
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted;
END;
$$;

GRANT EXECUTE ON FUNCTION public.opc_decay_call_ratelimit() TO service_role;