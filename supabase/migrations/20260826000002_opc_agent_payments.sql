-- ============================================================================
-- Phase 2.1.2 — opc_agent_payments
--
-- Append-only payment event log. Every gateway webhook (Stripe,
-- WeChat Pay, 支付宝, on-chain) writes one row. `external_ref` is the
-- gateway transaction id and is unique — duplicate webhooks collapse.
--
-- Pairs with opc_agent_invoices: every payment links to one invoice.
-- The unique index on (invoice_id) ON CONFLICT is intentionally absent
-- because we want to support split payments later (Phase 6).
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.opc_agent_payments (
  id              TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  invoice_id      TEXT NOT NULL,                          -- FK conceptually; no constraint to keep migration independent
  method          TEXT NOT NULL CHECK (method IN ('stripe','wechat_pay','alipay','on_chain','manual')),
  external_ref    TEXT NOT NULL UNIQUE,
  amount_cents    INTEGER NOT NULL,
  currency        TEXT NOT NULL DEFAULT 'CNY',
  status          TEXT NOT NULL DEFAULT 'succeeded'
                  CHECK (status IN ('pending','succeeded','failed','refunded')),
  raw_payload     JSONB NOT NULL DEFAULT '{}'::jsonb,
  received_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_opc_payments_invoice ON public.opc_agent_payments(invoice_id);
CREATE INDEX IF NOT EXISTS idx_opc_payments_method  ON public.opc_agent_payments(method, status, received_at DESC);
CREATE INDEX IF NOT EXISTS idx_opc_payments_received ON public.opc_agent_payments(received_at DESC);

ALTER TABLE public.opc_agent_payments ENABLE ROW LEVEL SECURITY;

-- Same visibility rules as invoices: public can see succeeded/refunded
-- (the historical record); only payer + admin can see pending/failed.
DROP POLICY IF EXISTS "public_reads_visible_payments" ON public.opc_agent_payments;
CREATE POLICY "public_reads_visible_payments" ON public.opc_agent_payments
  FOR SELECT TO anon, authenticated
  USING (status IN ('succeeded','refunded'));

DROP POLICY IF EXISTS "caller_reads_own_payments" ON public.opc_agent_payments;
CREATE POLICY "caller_reads_own_payments" ON public.opc_agent_payments
  FOR SELECT TO authenticated
  USING (
    status IN ('succeeded','refunded')
    OR invoice_id IN (
      SELECT id FROM public.opc_agent_invoices WHERE payer_id = auth.uid()::text
    )
  );

DROP POLICY IF EXISTS "service_role_all_opc_payments" ON public.opc_agent_payments;
CREATE POLICY "service_role_all_opc_payments" ON public.opc_agent_payments
  FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT SELECT         ON public.opc_agent_payments TO anon, authenticated;
GRANT ALL            ON public.opc_agent_payments TO service_role;


-- ---- opc_record_payment --------------------------------------------------
-- Service-role-only RPC called by gateway webhooks. Returns the existing
-- row on conflict (idempotent on external_ref).
CREATE OR REPLACE FUNCTION public.opc_record_payment(
  p_invoice_id    TEXT,
  p_method        TEXT,
  p_external_ref  TEXT,
  p_amount_cents  INTEGER,
  p_currency      TEXT    DEFAULT 'CNY',
  p_status        TEXT    DEFAULT 'succeeded',
  p_raw_payload   JSONB   DEFAULT '{}'::jsonb
)
RETURNS TABLE (id TEXT, created BOOLEAN)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id      TEXT;
  v_created BOOLEAN := false;
BEGIN
  IF p_method NOT IN ('stripe','wechat_pay','alipay','on_chain','manual') THEN
    RAISE EXCEPTION 'unknown method: %', p_method USING ERRCODE = '22000';
  END IF;
  IF p_status NOT IN ('pending','succeeded','failed','refunded') THEN
    RAISE EXCEPTION 'invalid status: %', p_status USING ERRCODE = '22000';
  END IF;

  -- Idempotent insert
  INSERT INTO public.opc_agent_payments (invoice_id, method, external_ref, amount_cents, currency, status, raw_payload)
    VALUES (p_invoice_id, p_method, p_external_ref, p_amount_cents, p_currency, p_status, p_raw_payload)
    ON CONFLICT (external_ref) DO NOTHING
    RETURNING id INTO v_id;

  IF v_id IS NULL THEN
    SELECT id INTO v_id FROM public.opc_agent_payments WHERE external_ref = p_external_ref;
  ELSE
    v_created := true;
    -- If payment is succeeded and invoice is still issued, flip to paid
    IF p_status = 'succeeded' THEN
      UPDATE public.opc_agent_invoices
         SET status = 'paid', paid_at = COALESCE(paid_at, now())
       WHERE id = p_invoice_id AND status = 'issued';
    END IF;
    -- Audit row
    INSERT INTO public.opc_audit_log (subject_kind, subject_id, action, target_kind, target_id, metadata)
      VALUES ('system', 'gateway_webhook', 'payment.recorded', 'agent_payment', v_id,
              jsonb_build_object('method', p_method, 'invoice_id', p_invoice_id, 'amount_cents', p_amount_cents));
  END IF;

  RETURN QUERY SELECT v_id, v_created;
END;
$$;

GRANT EXECUTE ON FUNCTION public.opc_record_payment(TEXT, TEXT, TEXT, INTEGER, TEXT, TEXT, JSONB) TO service_role;


-- ---- opc_list_payments ---------------------------------------------------
CREATE OR REPLACE FUNCTION public.opc_list_payments(
  p_invoice_id TEXT DEFAULT NULL,
  p_limit      INTEGER DEFAULT 20,
  p_offset     INTEGER DEFAULT 0
)
RETURNS TABLE (
  id            TEXT,
  invoice_id    TEXT,
  method        TEXT,
  external_ref  TEXT,
  amount_cents  INTEGER,
  currency      TEXT,
  status        TEXT,
  received_at   TIMESTAMPTZ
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
    SELECT p.id, p.invoice_id, p.method, p.external_ref, p.amount_cents, p.currency, p.status, p.received_at
      FROM public.opc_agent_payments p
     WHERE (p_invoice_id IS NULL OR p.invoice_id = p_invoice_id)
       AND p.invoice_id IN (
         SELECT id FROM public.opc_agent_invoices WHERE payer_id = v_caller
       )
     ORDER BY p.received_at DESC
     LIMIT p_limit OFFSET p_offset;
END;
$$;

GRANT EXECUTE ON FUNCTION public.opc_list_payments(TEXT, INTEGER, INTEGER) TO authenticated;