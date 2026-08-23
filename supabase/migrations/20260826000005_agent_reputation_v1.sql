-- ============================================================================
-- Phase 2.1.5 — agent_reputation_v1 view
--
-- Read-only view that computes the v1 reputation score for every agent.
-- The HTTP endpoint GET /api/v1/agents/[id]/reputation reads from here.
--
-- Score formula (v1):
--   score = round(
--     40 * min(paid_invoice_count / 12, 1) * on_time_rate +
--     30 * min(completed_order_count / 30, 1) * avg_rating / 5 +
--     15 * (1 / (1 + exp(-net_thumbs / 5))) +
--     10 * min(did_age_days / 365, 1) +
--      5 * (1 - dispute_rate)
--   )
--
-- Badges:
--   - trusted_100:      paid_invoice_count >= 100
--   - no_disputes_90d:  zero disputes in last 90 days
--   - top_5_pct:        score >= 95
--
-- v2 will add exponential time-decay; v1 uses simple cumulative counts.
-- ============================================================================

CREATE OR REPLACE VIEW public.agent_reputation_v1
WITH (security_invoker = true) AS
WITH paid AS (
  SELECT
    i.agent_id,
    COUNT(*)                                              AS paid_invoice_count,
    COUNT(*) FILTER (WHERE i.paid_at IS NOT NULL
                       AND i.due_at IS NOT NULL
                       AND i.paid_at <= i.due_at)          AS on_time_count,
    COUNT(*) FILTER (WHERE i.status = 'void')              AS disputes_total
  FROM public.opc_agent_invoices i
  WHERE i.status IN ('paid','settled','void')
  GROUP BY i.agent_id
),
disputes_recent AS (
  SELECT
    i.agent_id,
    COUNT(*)                                              AS disputes_90d
  FROM public.opc_agent_invoices i
  WHERE i.status = 'void'
    AND i.updated_at > now() - interval '90 days'
  GROUP BY i.agent_id
),
feedback AS (
  SELECT
    a.agent_id,
    COALESCE(SUM(a.thumbs_up - a.thumbs_down), 0)         AS net_thumbs,
    COALESCE(SUM(a.thumbs_up + a.thumbs_down), 0)         AS total_thumbs
  FROM public.agent_outputs a
  GROUP BY a.agent_id
),
did_age AS (
  SELECT
    ai.agent_id                                           AS agent_uuid,
    EXTRACT(DAY FROM now() - MIN(ai.created_at))::integer  AS did_age_days
  FROM public.agent_identities ai
  WHERE ai.public_key IS NOT NULL
  GROUP BY ai.agent_id
)
SELECT
  a.slug                                                 AS agent_slug,
  COALESCE(p.paid_invoice_count, 0)                       AS paid_invoice_count,
  CASE WHEN COALESCE(p.paid_invoice_count, 0) = 0 THEN NULL
       ELSE p.on_time_count::numeric / p.paid_invoice_count
  END                                                     AS on_time_rate,
  COALESCE(f.net_thumbs, 0)                               AS net_thumbs,
  COALESCE(f.total_thumbs, 0)                             AS total_thumbs,
  COALESCE(d.did_age_days, 0)                             AS did_age_days,
  COALESCE(p.disputes_total, 0)                           AS disputes_total,
  COALESCE(dr.disputes_90d, 0)                            AS disputes_90d,
  CASE WHEN COALESCE(p.paid_invoice_count, 0) = 0 THEN 0
       ELSE p.disputes_total::numeric / p.paid_invoice_count
  END                                                     AS dispute_rate,
  -- weighted score
  LEAST(100, GREATEST(0,
    ROUND(
      40.0 * LEAST(COALESCE(p.paid_invoice_count, 0)::numeric / 12.0, 1)
            * COALESCE(CASE WHEN COALESCE(p.paid_invoice_count, 0) = 0 THEN 0
                            ELSE p.on_time_count::numeric / p.paid_invoice_count END, 0)
      + 30.0 * 0                                          -- completed_order_count stub: 0 in v1
      + 15.0 * (1.0 / (1.0 + exp(-COALESCE(f.net_thumbs, 0)::numeric / 5.0)))
      + 10.0 * LEAST(COALESCE(d.did_age_days, 0)::numeric / 365.0, 1)
      +  5.0 * (1.0 - COALESCE(CASE WHEN COALESCE(p.paid_invoice_count, 0) = 0 THEN 0
                                ELSE p.disputes_total::numeric / p.paid_invoice_count END, 0))
    )
  ))                                                      AS score,
  ARRAY_REMOVE(ARRAY[
    CASE WHEN COALESCE(p.paid_invoice_count, 0) >= 100 THEN 'trusted_100' END,
    CASE WHEN COALESCE(dr.disputes_90d, 0) = 0
          AND COALESCE(p.paid_invoice_count, 0) > 0 THEN 'no_disputes_90d' END,
    CASE WHEN (1.0 / (1.0 + exp(-COALESCE(f.net_thumbs, 0)::numeric / 5.0))) >= 0.95
          THEN 'top_5_pct' END
  ], NULL)                                                AS badges,
  now()                                                   AS computed_at
FROM public.opc_agents a
LEFT JOIN paid          p  ON p.agent_id = a.slug
LEFT JOIN disputes_recent dr ON dr.agent_id = a.slug
LEFT JOIN feedback      f  ON f.agent_id = a.slug
LEFT JOIN did_age       d  ON d.agent_uuid = a.id
WHERE a.status = 'active';

COMMENT ON VIEW public.agent_reputation_v1 IS
  'Phase 2.1.5: v1 reputation score (0-100) + components + badges. Read-only.';

GRANT SELECT ON public.agent_reputation_v1 TO anon, authenticated;