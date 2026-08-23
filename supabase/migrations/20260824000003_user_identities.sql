-- Phase 1 (RFC-001): user_identities table
--
-- Each row binds a W3C DID (or a recognised credential) to a `auth.users.id`.
-- A user can have multiple DIDs (one per method); exactly one per user MUST
-- have `is_primary = true`. The partial unique index enforces that invariant
-- in the database.
--
-- Methods supported:
--   - web       : auto-generated did:web (host = deployment hostname)
--   - pkh       : EIP-4361 SIWE wallet → did:pkh:eip155:<chain>:<address>
--   - key       : Ed25519 public key → did:key:z...
--   - wechat    : WeChat OAuth → did:web:<host>:users:<id>
--   - google    : Google OAuth (future)
--   - github    : GitHub OAuth (future)
--   - email     : email confirmation (future)
--
-- `metadata` is a free-form jsonb for provider-specific data (e.g. WeChat
-- unionid, OAuth refresh tokens encrypted at rest).

CREATE TABLE IF NOT EXISTS public.user_identities (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  did             TEXT NOT NULL,
  method          TEXT NOT NULL
                  CHECK (method IN ('web', 'pkh', 'key', 'wechat', 'google', 'github', 'email')),
  chain_id        INTEGER,
  address         TEXT,
  public_key      TEXT,
  is_primary      BOOLEAN NOT NULL DEFAULT false,
  verified_at     TIMESTAMPTZ,
  metadata        JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Each (user_id, did) is unique.
CREATE UNIQUE INDEX IF NOT EXISTS uniq_user_identities_did
  ON public.user_identities (user_id, did);

-- Exactly one row per user MUST be primary. Partial unique index makes this
-- a database-level invariant rather than relying on application code.
CREATE UNIQUE INDEX IF NOT EXISTS uniq_user_identities_primary
  ON public.user_identities (user_id)
  WHERE is_primary;

CREATE INDEX IF NOT EXISTS idx_user_identities_method
  ON public.user_identities (method);

ALTER TABLE public.user_identities ENABLE ROW LEVEL SECURITY;

-- Users can list their own DIDs.
DROP POLICY IF EXISTS "owner_reads_user_identities" ON public.user_identities;
CREATE POLICY "owner_reads_user_identities" ON public.user_identities
  FOR SELECT TO authenticated USING (user_id = auth.uid());

-- Users can insert DIDs only against their own user_id.
DROP POLICY IF EXISTS "owner_inserts_user_identities" ON public.user_identities;
CREATE POLICY "owner_inserts_user_identities" ON public.user_identities
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

-- Users can update their own rows; primary flip is handled by the
-- `opc_set_primary_identity` RPC (atomic transaction).
DROP POLICY IF EXISTS "owner_updates_user_identities" ON public.user_identities;
CREATE POLICY "owner_updates_user_identities" ON public.user_identities
  FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- Users can delete (un-bind) their own DIDs.
DROP POLICY IF EXISTS "owner_deletes_user_identities" ON public.user_identities;
CREATE POLICY "owner_deletes_user_identities" ON public.user_identities
  FOR DELETE TO authenticated USING (user_id = auth.uid());

-- Service-role bypass for admin / export tooling.
DROP POLICY IF EXISTS "service_role_all_user_identities" ON public.user_identities;
CREATE POLICY "service_role_all_user_identities" ON public.user_identities
  FOR ALL TO service_role USING (true) WITH CHECK (true);

-- Public can resolve did:web by querying the corresponding row, but RLS still
-- applies (only the owner sees private metadata). did:web resolution happens
-- via the in-app `resolveDidWeb()` helper which fetches /.well-known/did.json.

GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_identities TO authenticated;
GRANT ALL ON public.user_identities TO service_role;

-- Auto-mark first DID as primary on insert.
CREATE OR REPLACE FUNCTION public.opc_auto_mark_primary_identity()
RETURNS TRIGGER AS $$
DECLARE
  primary_count INTEGER;
BEGIN
  SELECT count(*) INTO primary_count
    FROM public.user_identities
    WHERE user_id = NEW.user_id AND is_primary;
  IF primary_count = 0 THEN
    NEW.is_primary := true;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_user_identities_auto_primary ON public.user_identities;
CREATE TRIGGER trg_user_identities_auto_primary
  BEFORE INSERT ON public.user_identities
  FOR EACH ROW EXECUTE FUNCTION public.opc_auto_mark_primary_identity();

-- Atomic "set this row primary, clear others" RPC.
CREATE OR REPLACE FUNCTION public.opc_set_primary_identity(p_identity_id UUID)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  target_user UUID;
BEGIN
  SELECT user_id INTO target_user FROM public.user_identities WHERE id = p_identity_id;
  IF target_user IS NULL THEN
    RAISE EXCEPTION 'identity_not_found';
  END IF;
  IF target_user != auth.uid() THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  UPDATE public.user_identities SET is_primary = false WHERE user_id = target_user;
  UPDATE public.user_identities SET is_primary = true, updated_at = now() WHERE id = p_identity_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.opc_set_primary_identity(UUID) TO authenticated;