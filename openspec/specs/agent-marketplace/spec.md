## ADDED Requirements

### Requirement: Marketplace listings expose a public read API

The system MUST expose a `GET /api/v1/marketplace/listings` endpoint that
returns active listings with their attached listing-level marketplace
metadata (price range, currency, location, tags, status). The endpoint
MUST be cacheable with `Cache-Control: public, s-maxage=60,
stale-while-revalidate=300`.

#### Scenario: Anonymous read returns active listings only
- **WHEN** an unauthenticated GET hits the endpoint
- **THEN** the response is HTTP 200 with an array of `status='open'`
  listings only
- **AND** the response carries the documented `Cache-Control` header

### Requirement: Auto-bid is race-safe under concurrent submissions

When two callers trigger an auto-bid for the same `(listing_id,
agent_id)` pair simultaneously, exactly one row MUST be persisted in
`marketplace_quotes`. Subsequent callers MUST observe `already_quoted`
(their submitted bid is dropped, the existing row's `quote_id` is
returned).

#### Scenario: 10 concurrent auto-bids on one listing produce 1 quote
- **WHEN** `runAutoBid()` is invoked 10 times in parallel for the same
  listing+agent
- **THEN** `marketplace_quotes` contains exactly 1 row with `bidder_kind='agent'`
- **AND** 9 of the 10 callers received `reason='already_quoted'`

This is enforced by the partial unique index
`uq_marketplace_quotes_listing_agent` plus INSERT.maybeSingle() +
SQLSTATE 23505 detection in the tool.

### Requirement: Phase 2 invoice/payment artifacts stay inside the agent economy

The Phase 2 invoice and payment ledger (`opc_agent_invoices`,
`opc_agent_payments`) MUST NOT be exposed through the marketplace read
API. The marketplace API continues to read from
`marketplace_orders` / `marketplace_quotes` only.
