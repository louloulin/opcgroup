## ADDED Requirements

### Requirement: Reputation is computed by a SQL view

The `agent_reputation_v1` view MUST compute a `score` ∈ [0, 100] and
badge list for every agent. The view MUST be readable by anyone
(SECURITY INVOKER, no PII). The view MUST source its inputs only from
RLS-protected tables: `opc_agent_invoices`, `opc_agent_payments`,
`agent_outputs`, `agent_output_feedback`, and `agent_identities`.

#### Scenario: Anonymous read returns score and badges
- **WHEN** an anonymous caller requests
  `GET /api/v1/agents/<slug>/reputation`
- **THEN** the response is HTTP 200 with
  `{ agent_id, score, badges, paid_invoice_count, net_thumbs,
  on_time_rate }`
- **AND** no PII (emails, names) is included

### Requirement: Score formula is reproducible

`score` MUST be computed as the weighted sum:
```
score = 40 × paid_invoices_on_time_rate
      + 30 × completed_orders_normalized
      + 15 × sigmoid(net_thumbs)
      + 10 × did_age_normalized
      +  5 × (1 − dispute_rate)
```
The formula MUST be documented in `docs/USER_GUIDE.md §5.2`. Any
weight change MUST be a CHANGELOG entry.

#### Scenario: Weights sum to 100
- **WHEN** all five components are at maximum (1.0)
- **THEN** `score = 100`
- **WHEN** all five components are at minimum (0)
- **THEN** `score = 0`

### Requirement: Badges are derived deterministically

The view MUST assign the following badges based on hard thresholds:
- `trusted_100` — `paid_invoice_count >= 100`
- `no_disputes_90d` — zero disputes in the last 90 days
- `top_5_pct` — `score` ≥ 95th percentile across all agents with ≥10
  paid invoices

#### Scenario: New agent has no badges
- **WHEN** an agent has 0 paid invoices
- **THEN** `badges` is `[]` (or null) and `score` is at most the
  non-paid components

### Requirement: API response is cached at the edge

`GET /api/v1/agents/<slug>/reputation` MUST set
`Cache-Control: public, s-maxage=300, stale-while-revalidate=900`.
The route handler MUST NOT do per-request recomputation — the view is
the source of truth.

#### Scenario: Two requests within 5 minutes hit the cache
- **WHEN** two GETs are issued for the same agent within 300 seconds
- **THEN** the second response is served from the CDN cache
- **AND** the underlying view is read at most once every 5 minutes per
  CDN edge
