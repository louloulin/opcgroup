-- ============================================================================
-- Phase 2.1.4 — Auto-bid race fix
--
-- `runAutoBid` in src/lib/agent/tools/auto-bid.ts does:
--   1. SELECT existing quote
--   2. (RACE WINDOW) two concurrent calls both see no row
--   3. INSERT
--
-- This migration adds a partial unique index that makes the race safe at
-- the DB layer: any duplicate INSERT raises a unique-violation (Postgres
-- SQLSTATE 23505), which the application code treats as "already quoted".
--
-- The partial WHERE clause is intentional: human bidders are not subject
-- to auto-bid races (they explicitly click), so we don't constrain their
-- quoting.
-- ============================================================================

CREATE UNIQUE INDEX IF NOT EXISTS uq_marketplace_quotes_listing_agent
  ON public.marketplace_quotes(listing_id, bidder_id)
  WHERE bidder_kind = 'agent';

COMMENT ON INDEX uq_marketplace_quotes_listing_agent IS
  'Phase 2.1.4: prevents auto-bid double-submit. Application catches 23505 and treats as already_quoted.';