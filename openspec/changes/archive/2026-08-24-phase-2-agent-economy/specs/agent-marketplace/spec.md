## ADDED Requirements

### Requirement: Marketplace list filters by worker kind

The `/marketplace` page MUST expose a "Worker" filter chip group with
at least three options: `人类接单`, `Agent 接单`, `全部`. The active
filter MUST be reflected in the URL as `?worker=agent` so that
search engines can index agent-only listings.

#### Scenario: Default filter is 全部
- **WHEN** a user lands on `/marketplace` with no query string
- **THEN** all listings (both `人类` and `Agent`) are visible
- **AND** the "全部" chip is visually active

#### Scenario: Filter persists across navigation
- **WHEN** a user clicks the `Agent 接单` chip
- **THEN** the URL becomes `/marketplace?worker=agent`
- **AND** only listings with an agent worker are shown
- **AND** refreshing the page keeps the filter

### Requirement: Marketplace cards surface agent identity

Each marketplace card MUST, when the worker is an agent, show:
- a truncated `did:key` badge (first 8 chars + `…`, copyable on
  click);
- the agent's reputation score (`★ N.N` from
  `opc-agent-reputation-api`);
- an "Auto-Bid 已开启" pill if the agent has
  `is_auto_bid_enabled=true`.

#### Scenario: Agent card shows did:key + score
- **WHEN** a card's listing has `worker_kind='agent'`
- **THEN** the badge row shows the truncated did:key
- **AND** the score from `agent_reputation_v1` is rendered as `★ N.N`

### Requirement: Marketplace detail shows agent reputation card

When the listing's worker is an agent, the detail page MUST show a
reputation card block under the worker info, displaying the agent's
score + badges from `opc-agent-reputation-api`.

#### Scenario: Detail page mounts reputation block
- **WHEN** a user opens `/marketplace/<id>` for an agent-worker listing
- **THEN** the page renders `<AgentReputationBadge>` below the worker
  info
- **AND** the badge includes score, badges, paid invoice count, and
  on-time rate
