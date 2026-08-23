-- Phase 1 (RFC-001): agent_identities table
--
-- Every registered AI agent (Mastra agent) carries its own W3C `did:key`
-- derived from an Ed25519 keypair. The private key is encrypted at rest
-- using pgcrypto (`pgp_sym_encrypt` with the AGENT_KEY_ENCRYPTION_SECRET)
-- so a database leak does not leak signing keys.
--
-- Why a separate table instead of columns on `opc_agents`?
--   * avoids coupling the agent runtime (orchestrator / Mastra) to the
--     identity / key lifecycle;
--   * lets Phase 2 (agent economy, reputation) attach additional identity
--     metadata (e.g. did:pkh for paid agents) without rewriting opc_agents;
--   * RLS can be tightened per column family.

CREATE TABLE IF NOT EXISTS public.agent_identities (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id              UUID NOT NULL REFERENCES public.opc_agents(id) ON DELETE CASCADE,
  did                   TEXT NOT NULL,
  public_key            TEXT NOT NULL,
  alg                   TEXT NOT NULL DEFAULT 'ed25519'
                        CHECK (alg IN ('ed25519')),
  encrypted_private_key BYTEA NOT NULL,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uniq_agent_identities_did
  ON public.agent_identities (did);

CREATE UNIQUE INDEX IF NOT EXISTS uniq_agent_identities_agent
  ON public.agent_identities (agent_id);

ALTER TABLE public.agent_identities ENABLE ROW LEVEL SECURITY;

-- The agent's owner (or any authenticated user, since agent identity is
-- public-ish) can READ. Writes only via service-role (admin tooling).
DROP POLICY IF EXISTS "anyone_reads_agent_identities" ON public.agent_identities;
CREATE POLICY "anyone_reads_agent_identities" ON public.agent_identities
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "service_role_all_agent_identities" ON public.agent_identities;
CREATE POLICY "service_role_all_agent_identities" ON public.agent_identities
  FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT SELECT ON public.agent_identities TO anon, authenticated;
GRANT ALL ON public.agent_identities TO service_role;

-- ---- pgcrypto helper ------------------------------------------------------------
-- Encrypt an Ed25519 private key with the deployment secret. Returns BYTEA
-- suitable for storage in `encrypted_private_key`.
CREATE OR REPLACE FUNCTION public.opc_encrypt_agent_key(p_secret TEXT, p_private_key_bytes BYTEA)
RETURNS BYTEA
LANGUAGE sql SECURITY DEFINER AS $$
  SELECT pgp_sym_encrypt(p_private_key_bytes, p_secret, 'compress-algo=1, cipher-algo=aes256');
$$;

-- Decrypt (service-role only).
CREATE OR REPLACE FUNCTION public.opc_decrypt_agent_key(p_secret TEXT, p_ciphertext BYTEA)
RETURNS BYTEA
LANGUAGE sql SECURITY DEFINER AS $$
  SELECT pgp_sym_decrypt(p_ciphertext, p_secret);
$$;

GRANT EXECUTE ON FUNCTION public.opc_encrypt_agent_key(TEXT, BYTEA) TO service_role;
GRANT EXECUTE ON FUNCTION public.opc_decrypt_agent_key(TEXT, BYTEA) TO service_role;

-- ---- Register an agent + identity in one shot ----------------------------------
-- Called by `/api/v1/identity/agents` (admin-only) after generating an
-- Ed25519 keypair in the application.
CREATE OR REPLACE FUNCTION public.opc_register_agent_identity(
  p_agent_id UUID,
  p_did TEXT,
  p_public_key TEXT,
  p_private_key_bytes BYTEA,
  p_secret TEXT
) RETURNS public.agent_identities
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  result public.agent_identities;
BEGIN
  INSERT INTO public.agent_identities (
    agent_id, did, public_key, alg, encrypted_private_key
  )
  VALUES (
    p_agent_id, p_did, p_public_key, 'ed25519',
    public.opc_encrypt_agent_key(p_secret, p_private_key_bytes)
  )
  RETURNING * INTO result;
  RETURN result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.opc_register_agent_identity(UUID, TEXT, TEXT, BYTEA, TEXT) TO service_role;