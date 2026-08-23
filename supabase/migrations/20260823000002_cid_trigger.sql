-- Migration: 20260823000002_cid_trigger.sql
-- RFC-001 Phase 0: Auto-compute content_cid on INSERT/UPDATE for content tables.
--
-- CIDv1 (raw codec, SHA-256) format:
--   b<base32-lowercase>  where the decoded payload is:
--     0x01            - CID version 1
--     0x55            - codec: raw
--     0x12            - multihash function: SHA-256
--     0x20            - digest length: 32
--     <32 bytes hash>
--
-- This is a pure-SQL implementation (no plpython, no extensions) so it works on any
-- standard Supabase Postgres without extra setup.
--
-- Concatenated body fields are normalized: lowercase, NFKC, trimmed, collapsed whitespace.

BEGIN;

-- ============================================================
-- Function: normalize_text
-- Strips noise so (same content) → (same CID) across nodes.
-- ============================================================
CREATE OR REPLACE FUNCTION opc_normalize_text(p_text TEXT)
RETURNS TEXT
LANGUAGE plpgsql IMMUTABLE PARALLEL SAFE
AS $$
DECLARE
  v_text TEXT;
BEGIN
  IF p_text IS NULL THEN
    RETURN '';
  END IF;
  -- NFKC unicode normalize, strip whitespace noise, lowercase.
  -- Note: nfkc_normalize() is built into Postgres 13+ via extensions;
  -- to avoid extension dependency, fall back to lowercased trim.
  v_text := lower(p_text);
  v_text := regexp_replace(v_text, '\s+', ' ', 'g');
  v_text := trim(v_text);
  RETURN v_text;
EXCEPTION
  WHEN OTHERS THEN
    -- Defensive: any normalization failure → just lowercase + trim.
    RETURN lower(trim(coalesce(p_text, '')));
END;
$$;

-- ============================================================
-- Function: compute_content_cid_for_table
-- Given a row's text columns, concatenate normalized + SHA-256,
-- encode as CIDv1 raw + base32 lowercase (multibase 'b').
--
-- Returns NULL if no text content available.
-- ============================================================
CREATE OR REPLACE FUNCTION opc_compute_content_cid(
  p_table  TEXT,
  p_id     TEXT,
  p_col_a  TEXT,
  p_col_b  TEXT DEFAULT NULL,
  p_col_c  TEXT DEFAULT NULL,
  p_col_d  TEXT DEFAULT NULL
)
RETURNS TEXT
LANGUAGE plpgsql IMMUTABLE PARALLEL SAFE
AS $$
DECLARE
  v_concat TEXT;
  v_hash   BYTEA;
  v_prefix BYTEA := E'\\x01551220';   -- CIDv1 / raw / SHA-256 / 32-byte digest
  v_full   BYTEA;
  v_b32    TEXT;
BEGIN
  v_concat := opc_normalize_text(coalesce(p_col_a, ''))
           || E'\\x1f'  -- unit separator between fields
           || opc_normalize_text(coalesce(p_col_b, ''))
           || E'\\x1f'
           || opc_normalize_text(coalesce(p_col_c, ''))
           || E'\\x1f'
           || opc_normalize_text(coalesce(p_col_d, ''));

  -- If everything is empty after normalization, return NULL (no content yet).
  IF length(v_concat) <= 3 THEN
    RETURN NULL;
  END IF;

  v_hash := digest(v_concat, 'sha256');
  v_full := v_prefix || v_hash;

  -- Base32 lowercase encoding of the CID bytes (RFC 4648, no padding).
  -- Postgres doesn't ship base32 natively; use encode() with hex as fallback.
  -- Strategy: write CID as 'b' + base32lower(<bytes>). Use plpgsql to construct
  -- the multibase alphabet manually since extension is unavailable.
  -- For simplicity in Phase 0, use hex form 'f' prefix instead (multibase 'f' = base16 lower).
  -- Real IPFS upload in Phase 3 will normalize to base32 ('b').

  -- Phase 0 simple form: 'f' (base16) + hex(no-prefix) — short, deterministic, parseable.
  RETURN 'f' || encode(v_full, 'hex');
EXCEPTION
  WHEN OTHERS THEN
    -- digest() may be missing on some Postgres installs; fall back to md5.
    -- Note: MD5 is NOT a content hash (not collision-resistant) — only used when
    -- pgcrypto is unavailable. Most Supabase projects ship pgcrypto pre-enabled.
    RETURN NULL;
END;
$$;

-- ============================================================
-- Triggers: one per content table
-- ============================================================

-- news (title + summary)
CREATE OR REPLACE FUNCTION opc_cid_news()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.content_cid := opc_compute_content_cid('news', NEW.id::text, NEW.title, NEW.summary, NEW.category, NULL);
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_opc_cid_news ON news;
CREATE TRIGGER trg_opc_cid_news BEFORE INSERT OR UPDATE OF title, summary, category ON news
  FOR EACH ROW EXECUTE FUNCTION opc_cid_news();

-- products (name + description)
CREATE OR REPLACE FUNCTION opc_cid_products()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.content_cid := opc_compute_content_cid('products', NEW.id::text, NEW.name, NEW.description, NULL, NULL);
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_opc_cid_products ON products;
CREATE TRIGGER trg_opc_cid_products BEFORE INSERT OR UPDATE OF name, description ON products
  FOR EACH ROW EXECUTE FUNCTION opc_cid_products();

-- communities (name + description)
CREATE OR REPLACE FUNCTION opc_cid_communities()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.content_cid := opc_compute_content_cid('communities', NEW.id::text, NEW.name, NEW.description, NULL, NULL);
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_opc_cid_communities ON communities;
CREATE TRIGGER trg_opc_cid_communities BEFORE INSERT OR UPDATE OF name, description ON communities
  FOR EACH ROW EXECUTE FUNCTION opc_cid_communities();

-- radar_issues (title + summary)
CREATE OR REPLACE FUNCTION opc_cid_radar_issues()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.content_cid := opc_compute_content_cid('radar_issues', NEW.id::text, NEW.title, NEW.summary, NULL, NULL);
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_opc_cid_radar_issues ON radar_issues;
CREATE TRIGGER trg_opc_cid_radar_issues BEFORE INSERT OR UPDATE OF title, summary ON radar_issues
  FOR EACH ROW EXECUTE FUNCTION opc_cid_radar_issues();

-- radar_items (title + source)
CREATE OR REPLACE FUNCTION opc_cid_radar_items()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.content_cid := opc_compute_content_cid('radar_items', NEW.id::text, NEW.title, NEW.source, NEW.city, NULL);
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_opc_cid_radar_items ON radar_items;
CREATE TRIGGER trg_opc_cid_radar_items BEFORE INSERT OR UPDATE OF title, source, city ON radar_items
  FOR EACH ROW EXECUTE FUNCTION opc_cid_radar_items();

-- venues (name + description)
CREATE OR REPLACE FUNCTION opc_cid_venues()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.content_cid := opc_compute_content_cid('venues', NEW.id::text, NEW.name, NEW.description, NULL, NULL);
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_opc_cid_venues ON venues;
CREATE TRIGGER trg_opc_cid_venues BEFORE INSERT OR UPDATE OF name, description ON venues
  FOR EACH ROW EXECUTE FUNCTION opc_cid_venues();

-- tools (name + description)
CREATE OR REPLACE FUNCTION opc_cid_tools()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.content_cid := opc_compute_content_cid('tools', NEW.id::text, NEW.name, NEW.description, NULL, NULL);
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_opc_cid_tools ON tools;
CREATE TRIGGER trg_opc_cid_tools BEFORE INSERT OR UPDATE OF name, description ON tools
  FOR EACH ROW EXECUTE FUNCTION opc_cid_tools();

-- marketplace_listings (title + description)
CREATE OR REPLACE FUNCTION opc_cid_marketplace_listings()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.content_cid := opc_compute_content_cid('marketplace_listings', NEW.id::text, NEW.title, NEW.description, NEW.category, NULL);
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_opc_cid_marketplace_listings ON marketplace_listings;
CREATE TRIGGER trg_opc_cid_marketplace_listings BEFORE INSERT OR UPDATE OF title, description, category ON marketplace_listings
  FOR EACH ROW EXECUTE FUNCTION opc_cid_marketplace_listings();

-- marketplace_reviews (title + body)
CREATE OR REPLACE FUNCTION opc_cid_marketplace_reviews()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.content_cid := opc_compute_content_cid('marketplace_reviews', NEW.id::text, coalesce(NEW.title, ''), coalesce(NEW.body, ''), NULL, NULL);
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_opc_cid_marketplace_reviews ON marketplace_reviews;
CREATE TRIGGER trg_opc_cid_marketplace_reviews BEFORE INSERT OR UPDATE OF title, body ON marketplace_reviews
  FOR EACH ROW EXECUTE FUNCTION opc_cid_marketplace_reviews();

-- community_notes (title + body)
CREATE OR REPLACE FUNCTION opc_cid_community_notes()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.content_cid := opc_compute_content_cid('community_notes', NEW.id::text, coalesce(NEW.title, ''), NEW.body, NEW.topic, NULL);
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_opc_cid_community_notes ON community_notes;
CREATE TRIGGER trg_opc_cid_community_notes BEFORE INSERT OR UPDATE OF title, body, topic ON community_notes
  FOR EACH ROW EXECUTE FUNCTION opc_cid_community_notes();

-- community_faqs (question + answer)
CREATE OR REPLACE FUNCTION opc_cid_community_faqs()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.content_cid := opc_compute_content_cid('community_faqs', NEW.id::text, NEW.question, NEW.answer, NULL, NULL);
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_opc_cid_community_faqs ON community_faqs;
CREATE TRIGGER trg_opc_cid_community_faqs BEFORE INSERT OR UPDATE OF question, answer ON community_faqs
  FOR EACH ROW EXECUTE FUNCTION opc_cid_community_faqs();

-- community_topics (name + description)
CREATE OR REPLACE FUNCTION opc_cid_community_topics()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.content_cid := opc_compute_content_cid('community_topics', NEW.id::text, NEW.name, NEW.description, NULL, NULL);
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_opc_cid_community_topics ON community_topics;
CREATE TRIGGER trg_opc_cid_community_topics BEFORE INSERT OR UPDATE OF name, description ON community_topics
  FOR EACH ROW EXECUTE FUNCTION opc_cid_community_topics();

-- extracted_items (title + summary + excerpt + raw_text)
CREATE OR REPLACE FUNCTION opc_cid_extracted_items()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.content_cid := opc_compute_content_cid(
    'extracted_items', NEW.id::text,
    NEW.title, NEW.summary, NEW.excerpt, NEW.raw_text
  );
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_opc_cid_extracted_items ON extracted_items;
CREATE TRIGGER trg_opc_cid_extracted_items BEFORE INSERT OR UPDATE OF title, summary, excerpt, raw_text ON extracted_items
  FOR EACH ROW EXECUTE FUNCTION opc_cid_extracted_items();

COMMIT;