-- Migration: 20260823_content_cids.sql
-- RFC-001 Phase 0: Content addressing + node identity for decentralized OPC community network.
--
-- Adds three columns to all content-bearing tables:
--   content_cid  TEXT  - SHA-256 CIDv1 of normalized body, computed by trigger
--   ipfs_uri     TEXT  - set after upload to IPFS in Phase 3 (NULL until then)
--   node_id      TEXT  - originating node, defaults to 'opc-main' for single-node deployment
--
-- Indexes on content_cid enable cross-node content lookup. Indexes on node_id enable
-- per-node filtering. Existing rows backfill node_id to 'opc-main'; content_cid stays
-- NULL until the trigger from 20260823_cid_trigger.sql runs.
--
-- Scope (13 content tables):
--   news, products, communities, radar_issues, radar_items,
--   venues, tools, marketplace_listings, marketplace_reviews,
--   community_notes, community_faqs, community_topics, extracted_items

BEGIN;

-- Helper macro-like comment:
--   Each ALTER TABLE uses IF NOT EXISTS so re-runs are no-ops.

ALTER TABLE news           ADD COLUMN IF NOT EXISTS content_cid TEXT;
ALTER TABLE news           ADD COLUMN IF NOT EXISTS ipfs_uri    TEXT;
ALTER TABLE news           ADD COLUMN IF NOT EXISTS node_id     TEXT NOT NULL DEFAULT 'opc-main';

ALTER TABLE products       ADD COLUMN IF NOT EXISTS content_cid TEXT;
ALTER TABLE products       ADD COLUMN IF NOT EXISTS ipfs_uri    TEXT;
ALTER TABLE products       ADD COLUMN IF NOT EXISTS node_id     TEXT NOT NULL DEFAULT 'opc-main';

ALTER TABLE communities    ADD COLUMN IF NOT EXISTS content_cid TEXT;
ALTER TABLE communities    ADD COLUMN IF NOT EXISTS ipfs_uri    TEXT;
ALTER TABLE communities    ADD COLUMN IF NOT EXISTS node_id     TEXT NOT NULL DEFAULT 'opc-main';

ALTER TABLE radar_issues   ADD COLUMN IF NOT EXISTS content_cid TEXT;
ALTER TABLE radar_issues   ADD COLUMN IF NOT EXISTS ipfs_uri    TEXT;
ALTER TABLE radar_issues   ADD COLUMN IF NOT EXISTS node_id     TEXT NOT NULL DEFAULT 'opc-main';

ALTER TABLE radar_items    ADD COLUMN IF NOT EXISTS content_cid TEXT;
ALTER TABLE radar_items    ADD COLUMN IF NOT EXISTS ipfs_uri    TEXT;
ALTER TABLE radar_items    ADD COLUMN IF NOT EXISTS node_id     TEXT NOT NULL DEFAULT 'opc-main';

ALTER TABLE venues         ADD COLUMN IF NOT EXISTS content_cid TEXT;
ALTER TABLE venues         ADD COLUMN IF NOT EXISTS ipfs_uri    TEXT;
ALTER TABLE venues         ADD COLUMN IF NOT EXISTS node_id     TEXT NOT NULL DEFAULT 'opc-main';

ALTER TABLE tools          ADD COLUMN IF NOT EXISTS content_cid TEXT;
ALTER TABLE tools          ADD COLUMN IF NOT EXISTS ipfs_uri    TEXT;
ALTER TABLE tools          ADD COLUMN IF NOT EXISTS node_id     TEXT NOT NULL DEFAULT 'opc-main';

ALTER TABLE marketplace_listings ADD COLUMN IF NOT EXISTS content_cid TEXT;
ALTER TABLE marketplace_listings ADD COLUMN IF NOT EXISTS ipfs_uri    TEXT;
ALTER TABLE marketplace_listings ADD COLUMN IF NOT EXISTS node_id     TEXT NOT NULL DEFAULT 'opc-main';

ALTER TABLE marketplace_reviews  ADD COLUMN IF NOT EXISTS content_cid TEXT;
ALTER TABLE marketplace_reviews  ADD COLUMN IF NOT EXISTS ipfs_uri    TEXT;
ALTER TABLE marketplace_reviews  ADD COLUMN IF NOT EXISTS node_id     TEXT NOT NULL DEFAULT 'opc-main';

ALTER TABLE community_notes ADD COLUMN IF NOT EXISTS content_cid TEXT;
ALTER TABLE community_notes ADD COLUMN IF NOT EXISTS ipfs_uri    TEXT;
ALTER TABLE community_notes ADD COLUMN IF NOT EXISTS node_id     TEXT NOT NULL DEFAULT 'opc-main';

ALTER TABLE community_faqs  ADD COLUMN IF NOT EXISTS content_cid TEXT;
ALTER TABLE community_faqs  ADD COLUMN IF NOT EXISTS ipfs_uri    TEXT;
ALTER TABLE community_faqs  ADD COLUMN IF NOT EXISTS node_id     TEXT NOT NULL DEFAULT 'opc-main';

ALTER TABLE community_topics ADD COLUMN IF NOT EXISTS content_cid TEXT;
ALTER TABLE community_topics ADD COLUMN IF NOT EXISTS ipfs_uri    TEXT;
ALTER TABLE community_topics ADD COLUMN IF NOT EXISTS node_id     TEXT NOT NULL DEFAULT 'opc-main';

ALTER TABLE extracted_items ADD COLUMN IF NOT EXISTS content_cid TEXT;
ALTER TABLE extracted_items ADD COLUMN IF NOT EXISTS ipfs_uri    TEXT;
ALTER TABLE extracted_items ADD COLUMN IF NOT EXISTS node_id     TEXT NOT NULL DEFAULT 'opc-main';

-- Indexes for cross-node lookups and per-node filtering.
CREATE INDEX IF NOT EXISTS idx_news_content_cid           ON news(content_cid);
CREATE INDEX IF NOT EXISTS idx_news_node_id               ON news(node_id);
CREATE INDEX IF NOT EXISTS idx_products_content_cid       ON products(content_cid);
CREATE INDEX IF NOT EXISTS idx_products_node_id           ON products(node_id);
CREATE INDEX IF NOT EXISTS idx_communities_content_cid    ON communities(content_cid);
CREATE INDEX IF NOT EXISTS idx_communities_node_id        ON communities(node_id);
CREATE INDEX IF NOT EXISTS idx_radar_issues_content_cid   ON radar_issues(content_cid);
CREATE INDEX IF NOT EXISTS idx_radar_issues_node_id       ON radar_issues(node_id);
CREATE INDEX IF NOT EXISTS idx_radar_items_content_cid    ON radar_items(content_cid);
CREATE INDEX IF NOT EXISTS idx_radar_items_node_id        ON radar_items(node_id);
CREATE INDEX IF NOT EXISTS idx_venues_content_cid         ON venues(content_cid);
CREATE INDEX IF NOT EXISTS idx_venues_node_id             ON venues(node_id);
CREATE INDEX IF NOT EXISTS idx_tools_content_cid          ON tools(content_cid);
CREATE INDEX IF NOT EXISTS idx_tools_node_id              ON tools(node_id);
CREATE INDEX IF NOT EXISTS idx_marketplace_listings_cid   ON marketplace_listings(content_cid);
CREATE INDEX IF NOT EXISTS idx_marketplace_listings_node  ON marketplace_listings(node_id);
CREATE INDEX IF NOT EXISTS idx_marketplace_reviews_cid    ON marketplace_reviews(content_cid);
CREATE INDEX IF NOT EXISTS idx_marketplace_reviews_node   ON marketplace_reviews(node_id);
CREATE INDEX IF NOT EXISTS idx_community_notes_cid       ON community_notes(content_cid);
CREATE INDEX IF NOT EXISTS idx_community_notes_node       ON community_notes(node_id);
CREATE INDEX IF NOT EXISTS idx_community_faqs_cid         ON community_faqs(content_cid);
CREATE INDEX IF NOT EXISTS idx_community_faqs_node        ON community_faqs(node_id);
CREATE INDEX IF NOT EXISTS idx_community_topics_cid       ON community_topics(content_cid);
CREATE INDEX IF NOT EXISTS idx_community_topics_node      ON community_topics(node_id);
CREATE INDEX IF NOT EXISTS idx_extracted_items_cid        ON extracted_items(content_cid);
CREATE INDEX IF NOT EXISTS idx_extracted_items_node       ON extracted_items(node_id);

-- Backfill node_id (DEFAULT already sets 'opc-main' for new rows; this protects existing rows).
UPDATE news              SET node_id = 'opc-main' WHERE node_id IS NULL;
UPDATE products          SET node_id = 'opc-main' WHERE node_id IS NULL;
UPDATE communities       SET node_id = 'opc-main' WHERE node_id IS NULL;
UPDATE radar_issues      SET node_id = 'opc-main' WHERE node_id IS NULL;
UPDATE radar_items       SET node_id = 'opc-main' WHERE node_id IS NULL;
UPDATE venues            SET node_id = 'opc-main' WHERE node_id IS NULL;
UPDATE tools             SET node_id = 'opc-main' WHERE node_id IS NULL;
UPDATE marketplace_listings SET node_id = 'opc-main' WHERE node_id IS NULL;
UPDATE marketplace_reviews  SET node_id = 'opc-main' WHERE node_id IS NULL;
UPDATE community_notes   SET node_id = 'opc-main' WHERE node_id IS NULL;
UPDATE community_faqs    SET node_id = 'opc-main' WHERE node_id IS NULL;
UPDATE community_topics  SET node_id = 'opc-main' WHERE node_id IS NULL;
UPDATE extracted_items   SET node_id = 'opc-main' WHERE node_id IS NULL;

COMMIT;