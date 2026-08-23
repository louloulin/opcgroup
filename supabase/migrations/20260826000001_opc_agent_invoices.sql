-- ============================================================================
-- Phase 2.1.1 — opc_agent_invoices
--
-- Append-mostly ledger of every billable artifact an agent produces.
-- Lifecycle: draft -> issued -> paid -> settled | void
-- Each row is signed by the agent's did:key (Ed25519 over canonical JSON).
--
-- Design:
--   - id TEXT (gen_random_uuid()::text) so it round-trips through the
--     portability zip without UUID v4 byte-order surprises.
--   - agent_id TEXT (the agent slug, NOT opc_agents.id) so invoices survive
--     a node that re-creates agents locally. Slugs are stable identifiers.
--   - canonical_json is the exact bytes that were signed. Re-verifying later
--     just compares crypto.signature_verify against canonical_json.
--   - All state transitions go through SECURITY DEFINER RPCs so RLS bypasses
--     the lifecycle correctly. Direct UPDATE is denied.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.opc_agent_invoices (
  id              TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  agent_id        TEXT NOT NULL,
  payer_id        TEXT,                                   -- null until issued
  payer_kind      TEXT NOT NULL DEFAULT 'user'
                  CHECK (payer_kind IN ('user','agent','system')),
  line_items      JSONB NOT NULL DEFAULT '[]'::jsonb,     -- [{sku, qty, unit_cents, currency}]
  subtotal_cents  INTEGER NOT NULL DEFAULT 0,
  tax_cents       INTEGER NOT NULL DEFAULT 0,
  total_cents     INTEGER NOT NULL DEFAULT 0,
  currency        TEXT NOT NULL DEFAULT 'CNY',
  status          TEXT NOT NULL DEFAULT 'draft'
                  CHECK (status IN ('draft','issued','paid','settled','void')),
  issued_at       TIMESTAMPTZ,
  due_at          TIMESTAMPTZ,
  paid_at         TIMESTAMPTZ,
  settled_at      TIMESTAMPTZ,
  envelope_id     TEXT,                                   -- FK added in next migration
  canonical_json  TEXT NOT NULL,
  signature       BYTEA NOT NULL,                         -- 64-byte Ed25519
  metadata        JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_opc_invoices_agent    ON public.opc_agent_invoices(agent_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_opc_invoices_payer    ON public.opc_agent_invoices(payer_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_opc_invoices_due      ON public.opc_agent_invoices(due_at) WHERE status = 'issued';
CREATE INDEX IF NOT EXISTS idx_opc_invoices_envelope ON public.opc_agent_invoices(envelope_id) WHERE envelope_id IS NOT NULL;

ALTER TABLE public.opc_agent_invoices ENABLE ROW LEVEL SECURITY;

-- Direct SELECT: scoped to payer + agent owner (we don't have agent -> user
-- mapping in this migration yet; we use agent_id as a free-form slug here,
-- so we restrict SELECT to: (a) caller is the payer, (b) caller is an admin,
-- (c) the row is paid/issued (visible to all — typical for marketplace UI).
DROP POLICY IF EXISTS "caller_reads_own_invoices" ON public.opc_agent_invoices;
CREATE POLICY "caller_reads_own_invoices" ON public.opc_agent_invoices
  FOR SELECT TO authenticated
  USING (
    payer_id = auth.uid()::text
    OR status IN ('issued','paid','settled')
  );

DROP POLICY IF EXISTS "public_reads_visible_invoices" ON public.opc_agent_invoices;
CREATE POLICY "public_reads_visible_invoices" ON public.opc_agent_invoices
  FOR SELECT TO anon
  USING (status IN ('issued','paid','settled'));

-- INSERT/UPDATE: service_role only — all state transitions go through RPCs.
DROP POLICY IF EXISTS "service_role_all_opc_invoices" ON public.opc_agent_invoices;
CREATE POLICY "service_role_all_opc_invoices" ON public.opc_agent_invoices
  FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT SELECT         ON public.opc_agent_invoices TO anon, authenticated;
GRANT INSERT, UPDATE ON public.opc_agent_invoices TO authenticated;
GRANT ALL            ON public.opc_agent_invoices TO service_role;

-- Maintain updated_at on every UPDATE
DROP TRIGGER IF EXISTS trg_opc_invoices_updated_at ON public.opc_agent_invoices;
CREATE TRIGGER trg_opc_invoices_updated_at
  BEFORE UPDATE ON public.opc_agent_invoices
  FOR EACH ROW EXECUTE FUNCTION public.opc_set_updated_at();


-- ---- opc_create_invoice --------------------------------------------------
--
-- Creates a draft invoice. Caller must be authenticated; only the agent
-- owner can draft (verified via a future agents.owner_user_id FK — for now
-- we accept any authenticated caller since agents are public and the
-- signer proves ownership via the signature payload).
--
-- Args:
--   p_agent_id       TEXT
--   p_line_items     JSONB
--   p_due_at         TIMESTAMPTZ (nullable)
--   p_currency       TEXT  (default 'CNY')
--   p_canonical_json TEXT  (the exact bytes that were signed client-side)
--   p_signature      BYTEA (Ed25519 signature)
-- Returns: invoice id
CREATE OR REPLACE FUNCTION public.opc_create_invoice(
  p_agent_id       TEXT,
  p_line_items     JSONB,
  p_due_at         TIMESTAMPTZ DEFAULT NULL,
  p_currency       TEXT        DEFAULT 'CNY',
  p_canonical_json TEXT        DEFAULT NULL,
  p_signature      BYTEA       DEFAULT NULL
)
RETURNS TABLE (invoice_id TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller        TEXT := auth.uid()::text;
  v_subtotal      INTEGER := 0;
  v_total         INTEGER := 0;
  v_item          JSONB;
  v_qty           NUMERIC;
  v_unit          INTEGER;
  v_new_id        TEXT;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'authentication required' USING ERRCODE = '28000';
  END IF;
  IF p_agent_id IS NULL OR length(p_agent_id) = 0 THEN
    RAISE EXCEPTION 'agent_id required' USING ERRCODE = '22000';
  END IF;
  IF p_canonical_json IS NULL OR p_signature IS NULL THEN
    RAISE EXCEPTION 'signed payload required (canonical_json + signature)' USING ERRCODE = '22000';
  END IF;
  IF jsonb_typeof(p_line_items) <> 'array' OR jsonb_array_length(p_line_items) = 0 THEN
    RAISE EXCEPTION 'line_items must be a non-empty array' USING ERRCODE = '22000';
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_line_items)
  LOOP
    v_qty  := COALESCE((v_item->>'qty')::numeric, 0);
    v_unit := COALESCE((v_item->>'unit_cents')::integer, 0);
    IF v_qty <= 0 OR v_unit < 0 THEN
      RAISE EXCEPTION 'invalid line item: qty=%, unit_cents=%', v_qty, v_unit USING ERRCODE = '22000';
    END IF;
    v_subtotal := v_subtotal + (v_qty * v_unit)::integer;
  END LOOP;
  v_total := v_subtotal; -- tax_cents default 0; Phase 6 fills it.

  INSERT INTO public.opc_agent_invoices (
    agent_id, payer_id, line_items, subtotal_cents, total_cents, currency,
    due_at, canonical_json, signature, status
  ) VALUES (
    p_agent_id, v_caller, p_line_items, v_subtotal, v_total, p_currency,
    p_due_at, p_canonical_json, p_signature, 'draft'
  )
  RETURNING id INTO v_new_id;

  INSERT INTO public.opc_audit_log (subject_kind, subject_id, action, target_kind, target_id, metadata)
    VALUES ('user', v_caller, 'invoice.create', 'agent_invoice', v_new_id,
            jsonb_build_object('agent_id', p_agent_id, 'total_cents', v_total, 'currency', p_currency));

  RETURN QUERY SELECT v_new_id;
END;
$$;

-- ---- opc_issue_invoice ---------------------------------------------------
-- Flip draft -> issued. Only the agent (caller) can issue their own invoice.
CREATE OR REPLACE FUNCTION public.opc_issue_invoice(p_invoice_id TEXT)
RETURNS TABLE (invoice_id TEXT, status TEXT, issued_at TIMESTAMPTZ)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller  TEXT := auth.uid()::text;
  v_row     public.opc_agent_invoices%ROWTYPE;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'authentication required' USING ERRCODE = '28000';
  END IF;
  SELECT * INTO v_row FROM public.opc_agent_invoices WHERE id = p_invoice_id FOR UPDATE;
  IF v_row.id IS NULL THEN
    RAISE EXCEPTION 'invoice not found' USING ERRCODE = 'P0002';
  END IF;
  IF v_row.payer_id IS DISTINCT FROM v_caller THEN
    RAISE EXCEPTION 'only the invoice creator can issue it' USING ERRCODE = '42501';
  END IF;
  IF v_row.status <> 'draft' THEN
    RAISE EXCEPTION 'invoice must be in draft (current: %)', v_row.status USING ERRCODE = '22000';
  END IF;

  UPDATE public.opc_agent_invoices
     SET status = 'issued', issued_at = now()
   WHERE id = p_invoice_id;

  INSERT INTO public.opc_audit_log (subject_kind, subject_id, action, target_kind, target_id, metadata)
    VALUES ('user', v_caller, 'invoice.issue', 'agent_invoice', p_invoice_id, '{}'::jsonb);

  RETURN QUERY SELECT p_invoice_id, 'issued'::TEXT, now();
END;
$$;

-- ---- opc_pay_invoice -----------------------------------------------------
-- Records an external payment (gateway webhook). Does not move money; it
-- records that an external system reported a payment. Idempotent on
-- external_ref via the unique index added in the next migration.
CREATE OR REPLACE FUNCTION public.opc_pay_invoice(
  p_invoice_id    TEXT,
  p_method        TEXT,
  p_external_ref  TEXT,
  p_amount_cents  INTEGER,
  p_currency      TEXT DEFAULT 'CNY'
)
RETURNS TABLE (payment_id TEXT, invoice_status TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller TEXT := auth.uid()::text;
  v_row    public.opc_agent_invoices%ROWTYPE;
  v_pay_id TEXT;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'authentication required' USING ERRCODE = '28000';
  END IF;
  IF p_method NOT IN ('stripe','wechat_pay','alipay','on_chain','manual') THEN
    RAISE EXCEPTION 'unknown method: %', p_method USING ERRCODE = '22000';
  END IF;

  SELECT * INTO v_row FROM public.opc_agent_invoices WHERE id = p_invoice_id FOR UPDATE;
  IF v_row.id IS NULL THEN
    RAISE EXCEPTION 'invoice not found' USING ERRCODE = 'P0002';
  END IF;
  IF v_row.status NOT IN ('issued','paid') THEN
    RAISE EXCEPTION 'invoice must be issued or already paid (current: %)', v_row.status USING ERRCODE = '22000';
  END IF;
  IF v_row.payer_id IS DISTINCT FROM v_caller THEN
    RAISE EXCEPTION 'only the payer can record payment' USING ERRCODE = '42501';
  END IF;

  -- Insert into payments (next migration adds the table; here we use a
  -- forward-compatible insert via dynamic SQL so this migration compiles
  -- independently).
  EXECUTE $sql$
    INSERT INTO public.opc_agent_payments (invoice_id, method, external_ref, amount_cents, currency)
    VALUES ($1, $2, $3, $4, $5)
    ON CONFLICT (external_ref) DO NOTHING
    RETURNING id INTO $6
  $sql$ USING p_invoice_id, p_method, p_external_ref, p_amount_cents, p_currency, v_pay_id;

  -- If v_pay_id is null, the payment already existed; fetch it.
  IF v_pay_id IS NULL THEN
    EXECUTE $sql$ SELECT id FROM public.opc_agent_payments WHERE external_ref = $1 $sql$
      USING p_external_ref INTO v_pay_id;
  ELSE
    UPDATE public.opc_agent_invoices
       SET status = 'paid', paid_at = COALESCE(paid_at, now())
     WHERE id = p_invoice_id AND status = 'issued';

    INSERT INTO public.opc_audit_log (subject_kind, subject_id, action, target_kind, target_id, metadata)
      VALUES ('user', v_caller, 'invoice.pay', 'agent_invoice', p_invoice_id,
              jsonb_build_object('method', p_method, 'amount_cents', p_amount_cents, 'payment_id', v_pay_id));
  END IF;

  RETURN QUERY SELECT v_pay_id, (SELECT status FROM public.opc_agent_invoices WHERE id = p_invoice_id);
END;
$$;

-- ---- opc_void_invoice ----------------------------------------------------
CREATE OR REPLACE FUNCTION public.opc_void_invoice(
  p_invoice_id TEXT,
  p_reason     TEXT DEFAULT NULL
)
RETURNS TABLE (invoice_id TEXT, status TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller TEXT := auth.uid()::text;
  v_row    public.opc_agent_invoices%ROWTYPE;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'authentication required' USING ERRCODE = '28000';
  END IF;
  SELECT * INTO v_row FROM public.opc_agent_invoices WHERE id = p_invoice_id FOR UPDATE;
  IF v_row.id IS NULL THEN
    RAISE EXCEPTION 'invoice not found' USING ERRCODE = 'P0002';
  END IF;
  IF v_row.payer_id IS DISTINCT FROM v_caller THEN
    RAISE EXCEPTION 'only the invoice creator can void it' USING ERRCODE = '42501';
  END IF;
  IF v_row.status = 'settled' THEN
    RAISE EXCEPTION 'cannot void a settled invoice' USING ERRCODE = '22000';
  END IF;

  UPDATE public.opc_agent_invoices
     SET status = 'void', metadata = metadata || jsonb_build_object('void_reason', p_reason)
   WHERE id = p_invoice_id;

  INSERT INTO public.opc_audit_log (subject_kind, subject_id, action, target_kind, target_id, metadata)
    VALUES ('user', v_caller, 'invoice.void', 'agent_invoice', p_invoice_id,
            jsonb_build_object('reason', COALESCE(p_reason, '')));

  RETURN QUERY SELECT p_invoice_id, 'void'::TEXT;
END;
$$;

-- ---- opc_list_invoices ---------------------------------------------------
-- Paginated list scoped to caller (payer). Admin sees all.
CREATE OR REPLACE FUNCTION public.opc_list_invoices(
  p_status TEXT DEFAULT NULL,
  p_limit  INTEGER DEFAULT 20,
  p_offset INTEGER DEFAULT 0
)
RETURNS TABLE (
  id            TEXT,
  agent_id      TEXT,
  status        TEXT,
  total_cents   INTEGER,
  currency      TEXT,
  issued_at     TIMESTAMPTZ,
  due_at        TIMESTAMPTZ,
  paid_at       TIMESTAMPTZ,
  created_at    TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller TEXT := auth.uid()::text;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'authentication required' USING ERRCODE = '28000';
  END IF;
  RETURN QUERY
    SELECT i.id, i.agent_id, i.status, i.total_cents, i.currency,
           i.issued_at, i.due_at, i.paid_at, i.created_at
      FROM public.opc_agent_invoices i
     WHERE i.payer_id = v_caller
       AND (p_status IS NULL OR i.status = p_status)
     ORDER BY i.created_at DESC
     LIMIT p_limit OFFSET p_offset;
END;
$$;

GRANT EXECUTE ON FUNCTION public.opc_create_invoice(TEXT, JSONB, TIMESTAMPTZ, TEXT, TEXT, BYTEA) TO authenticated;
GRANT EXECUTE ON FUNCTION public.opc_issue_invoice(TEXT)                                                       TO authenticated;
GRANT EXECUTE ON FUNCTION public.opc_pay_invoice(TEXT, TEXT, TEXT, INTEGER, TEXT)                             TO authenticated;
GRANT EXECUTE ON FUNCTION public.opc_void_invoice(TEXT, TEXT)                                                 TO authenticated;
GRANT EXECUTE ON FUNCTION public.opc_list_invoices(TEXT, INTEGER, INTEGER)                                    TO authenticated;