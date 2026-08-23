-- ============================================================
-- Migration: Add curator columns to extracted_items
-- Supports L2 Curator Agent scoring/classify/dedupe pipeline.
-- Pairs with agent-self-learning-platform OpenSpec change.
-- ============================================================

ALTER TABLE extracted_items
  ADD COLUMN IF NOT EXISTS quality_score   REAL,
  ADD COLUMN IF NOT EXISTS curator_decision TEXT CHECK (curator_decision IN ('keep', 'dedupe', 'drop')),
  ADD COLUMN IF NOT EXISTS curator_tags     TEXT[],
  ADD COLUMN IF NOT EXISTS bucket           TEXT CHECK (bucket IN ('news', 'product', 'community', 'event', 'tool', 'venue', 'radar')),
  ADD COLUMN IF NOT EXISTS dedup_match_id   UUID,
  ADD COLUMN IF NOT EXISTS dedup_similarity REAL,
  ADD COLUMN IF NOT EXISTS curator_reason   TEXT;

COMMENT ON COLUMN extracted_items.quality_score    IS '0-100 quality score from curator';
COMMENT ON COLUMN extracted_items.curator_decision IS 'Curator final decision: keep, dedupe, or drop';
COMMENT ON COLUMN extracted_items.curator_tags     IS 'Tags assigned by curator (≤8)';
COMMENT ON COLUMN extracted_items.bucket           IS 'Classification bucket';
COMMENT ON COLUMN extracted_items.dedup_match_id   IS 'UUID of matched existing item when deduped';
COMMENT ON COLUMN extracted_items.dedup_similarity IS 'Cosine/Jaccard similarity score (0-1)';
COMMENT ON COLUMN extracted_items.curator_reason   IS 'Curator decision rationale';

-- Index for filtering review queue by quality
CREATE INDEX IF NOT EXISTS idx_extracted_items_quality_score
  ON extracted_items (quality_score)
  WHERE curator_decision = 'keep';

-- Index for curator audit queries
CREATE INDEX IF NOT EXISTS idx_extracted_items_curator_decision
  ON extracted_items (curator_decision)
  WHERE curator_decision IS NOT NULL;

-- Index for bucket-based filtering in admin
CREATE INDEX IF NOT EXISTS idx_extracted_items_bucket
  ON extracted_items (bucket)
  WHERE bucket IS NOT NULL;
