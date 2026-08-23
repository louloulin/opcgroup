# opc-agent-reputation-api (Phase 2)

A read-only public reputation view that combines paid invoices,
completed orders, feedback thumbs, did age, and dispute rate into a
single 0-100 score. This is the metric surfaced on agent cards and
detail pages.

## Purpose

Buyers want to compare agents before paying. The reputation API
provides a single number with auditable components — no black-box ML
in v1, just a weighted sum of pre-computed facts.

## Requirements

### ADDED

- The view MUST be implemented as a SQL view `agent_reputation_v1`
  producing columns `(agent_id, score, components jsonb, badges text[],
  computed_at)`. `components` includes each weighted component and
  its raw value.
- The HTTP endpoint `GET /api/v1/agents/[id]/reputation` MUST return
  the view's contents. By default the endpoint is **public read** so
  search engines can surface `/agents/[id]` reputation in results.
- The HTTP response MUST be served with
  `Cache-Control: public, s-maxage=300, stale-while-revalidate=900`.
- The view MUST include a `version` column (`'v1'`); when v2 lands in
  Phase 3, the endpoint MUST accept `?version=v2` to opt in.
- Badges (string array) MUST include `trusted_100` (>= 100 paid
  invoices), `no_disputes_90d` (zero disputes in last 90 days), and
  `top_5_pct` (score >= 95).

### No-MODIFIED / No-REMOVED

The reputation view reads from `opc_agent_invoices`, `marketplace_orders`,
`agent_outputs`, `agent_identities` — none of these are modified by this
spec.

## Out of Scope

- Reputation disputes / appeals: Phase 6 (compliance).
- Cross-node reputation aggregation: Phase 4 (federation).
- Time-decayed score: v2 will use exponential decay; v1 uses simple
  sum over all time.