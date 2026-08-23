-- 20260624000001_fix_public_read_policies.sql
-- 
-- 背景：仪表盘数据已经积累 100+ 条（新闻 112、产品 85、社区 45 等），
--      但公开站点 /news、/products、/communities 等一直回退到 fallback 静态数据，
--      原因：anon 角色查询被 RLS 拒绝。
--      
-- 现有迁移已经定义了 "Public read <table>" USING (true) 策略，但 anon 端
-- 仍然收到 "permission denied"。这一迁移重新执行所有公开读策略，确保
-- 策略对 anon + authenticated 都生效。
--
-- 安全注意：所有策略都是 SELECT (read-only)。所有写操作仍走 RPC / admin。
-- 没有任何策略授权 INSERT/UPDATE/DELETE 给 anon。

-- 新闻
DROP POLICY IF EXISTS "Public read news" ON news;
CREATE POLICY "Public read news" ON news FOR SELECT TO anon, authenticated USING (true);

-- 产品
DROP POLICY IF EXISTS "Public read products" ON products;
CREATE POLICY "Public read products" ON products FOR SELECT TO anon, authenticated USING (true);

-- 社区
DROP POLICY IF EXISTS "Public read communities" ON communities;
CREATE POLICY "Public read communities" ON communities FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Public read community_faqs" ON community_faqs;
CREATE POLICY "Public read community_faqs" ON community_faqs FOR SELECT TO anon, authenticated USING (true);

-- 事件
DROP POLICY IF EXISTS "Public read events" ON events;
CREATE POLICY "Public read events" ON events FOR SELECT TO anon, authenticated USING (true);

-- 工具
DROP POLICY IF EXISTS "Public read tools" ON tools;
CREATE POLICY "Public read tools" ON tools FOR SELECT TO anon, authenticated USING (true);

-- 场地
DROP POLICY IF EXISTS "Public read venues" ON venues;
CREATE POLICY "Public read venues" ON venues FOR SELECT TO anon, authenticated USING (true);

-- 雷达
DROP POLICY IF EXISTS "Public read radar_issues" ON radar_issues;
CREATE POLICY "Public read radar_issues" ON radar_issues FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Public read radar_items" ON radar_items;
CREATE POLICY "Public read radar_items" ON radar_items FOR SELECT TO anon, authenticated USING (true);
