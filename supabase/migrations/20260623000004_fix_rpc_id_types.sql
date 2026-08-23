-- Fix: target tables (news, products, etc.) use integer or text IDs,
-- not UUID. The RPC declares v_new_id UUID which causes "text = uuid"
-- when RETURNING id INTO v_new_id.

CREATE OR REPLACE FUNCTION approve_extracted_item(
  p_item_id UUID, p_actor UUID, p_overrides JSONB DEFAULT '{}'
) RETURNS UUID AS $$
DECLARE v_item RECORD; v_new_id TEXT; v_review_id UUID;
BEGIN
  SELECT * INTO v_item FROM extracted_items WHERE id = p_item_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'item not found'; END IF;
  CASE v_item.target_type
    WHEN 'product' THEN INSERT INTO products (name, description, image, author, source, ai_extracted, source_post_id)
      VALUES (COALESCE(p_overrides->>'title', v_item.title), COALESCE(p_overrides->>'summary', v_item.summary),
        COALESCE(p_overrides->>'image', v_item.image), COALESCE(p_overrides->>'author', v_item.author, 'AI Agent'),
        'agent', true, v_item.url) RETURNING id::text INTO v_new_id;
    WHEN 'news' THEN INSERT INTO news (title, summary, date, source, category, image, ai_extracted, source_post_id)
      VALUES (COALESCE(p_overrides->>'title', v_item.title), COALESCE(p_overrides->>'summary', v_item.summary),
        COALESCE(p_overrides->>'date', to_char(now(), 'YYYY-MM-DD')), COALESCE(p_overrides->>'source', 'AI Agent'),
        COALESCE(p_overrides->>'category', '综合'), COALESCE(p_overrides->>'image', v_item.image), true, v_item.url) RETURNING id::text INTO v_new_id;
    WHEN 'community' THEN INSERT INTO communities (name, city, province, description, ai_extracted, source_post_id, summary)
      VALUES (COALESCE(p_overrides->>'title', v_item.title), COALESCE(p_overrides->>'city', ''), COALESCE(p_overrides->>'province', ''),
        COALESCE(p_overrides->>'summary', v_item.summary), true, v_item.url, COALESCE(p_overrides->>'summary', v_item.summary)) RETURNING id::text INTO v_new_id;
    WHEN 'event' THEN INSERT INTO events (title, description, city, ai_extracted, source_post_id)
      VALUES (COALESCE(p_overrides->>'title', v_item.title), COALESCE(p_overrides->>'summary', v_item.summary),
        COALESCE(p_overrides->>'city', ''), true, v_item.url) RETURNING id::text INTO v_new_id;
    WHEN 'tool' THEN INSERT INTO tools (name, description, category, ai_extracted, source_post_id)
      VALUES (COALESCE(p_overrides->>'title', v_item.title), COALESCE(p_overrides->>'summary', v_item.summary),
        COALESCE(p_overrides->>'category', ''), true, v_item.url) RETURNING id::text INTO v_new_id;
    WHEN 'venue' THEN INSERT INTO venues (name, description, city, ai_extracted, source_post_id)
      VALUES (COALESCE(p_overrides->>'title', v_item.title), COALESCE(p_overrides->>'summary', v_item.summary),
        COALESCE(p_overrides->>'city', ''), true, v_item.url) RETURNING id::text INTO v_new_id;
    WHEN 'radar' THEN
      v_new_id := p_item_id::text;
    ELSE RAISE EXCEPTION 'Unknown target_type: %', v_item.target_type;
  END CASE;
  UPDATE extracted_items SET status = 'published', updated_at = now() WHERE id = p_item_id;
  UPDATE review_queue SET status = 'approved', reviewed_by = p_actor, reviewed_at = now()
    WHERE extracted_item_id = p_item_id AND status = 'pending' RETURNING id INTO v_review_id;
  INSERT INTO audit_log (actor_id, action, target_type, target_id, payload, created_at)
    VALUES (p_actor, 'approve', v_item.target_type, v_new_id::uuid,
      jsonb_build_object('extracted_item_id', p_item_id, 'review_id', v_review_id, 'overrides', p_overrides), now());
  RETURN p_item_id;
END; $$ LANGUAGE plpgsql SECURITY DEFINER;

-- Also fix reject
CREATE OR REPLACE FUNCTION reject_extracted_item(p_item_id UUID, p_actor UUID, p_reason TEXT DEFAULT '') RETURNS VOID AS $$
BEGIN
  UPDATE extracted_items SET status = 'rejected', updated_at = now() WHERE id = p_item_id;
  UPDATE review_queue SET status = 'rejected', reviewed_by = p_actor, reviewed_at = now(), review_note = p_reason
    WHERE extracted_item_id = p_item_id AND status = 'pending';
  INSERT INTO audit_log (actor_id, action, target_type, target_id, payload, created_at)
    VALUES (p_actor, 'reject', (SELECT target_type FROM extracted_items WHERE id = p_item_id), p_item_id,
      jsonb_build_object('extracted_item_id', p_item_id, 'reason', p_reason), now());
END; $$ LANGUAGE plpgsql SECURITY DEFINER;
