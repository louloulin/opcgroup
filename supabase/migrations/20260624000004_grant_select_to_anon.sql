-- 20260624000004_grant_select_to_anon.sql
-- 修复：之前 RLS 策略对 anon/authenticated 是 USING (true)，但缺少 table-level GRANT。
-- Supabase 默认创建的表属于 postgres 角色，必须显式 GRANT 给 anon/authenticated 才能访问。
-- 这一迁移对所有公开内容表执行 GRANT SELECT。

GRANT SELECT ON news TO anon, authenticated;
GRANT SELECT ON products TO anon, authenticated;
GRANT SELECT ON communities TO anon, authenticated;
GRANT SELECT ON community_faqs TO anon, authenticated;
GRANT SELECT ON events TO anon, authenticated;
GRANT SELECT ON tools TO anon, authenticated;
GRANT SELECT ON venues TO anon, authenticated;
GRANT SELECT ON radar_issues TO anon, authenticated;
GRANT SELECT ON radar_items TO anon, authenticated;
