-- OPC Group 初始数据库架构

-- ============ 社区表 ============
CREATE TABLE IF NOT EXISTS communities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  city TEXT NOT NULL,
  province TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  tags TEXT[] NOT NULL DEFAULT '{}',
  price TEXT NOT NULL DEFAULT '',
  image TEXT,
  verified BOOLEAN NOT NULL DEFAULT false,
  established TEXT NOT NULL DEFAULT '',
  capacity INTEGER NOT NULL DEFAULT 0,
  tenants INTEGER NOT NULL DEFAULT 0,
  address TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============ 社区 FAQ 表 ============
CREATE TABLE IF NOT EXISTS community_faqs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id UUID NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

-- ============ 产品广场表 ============
CREATE TABLE IF NOT EXISTS products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  image TEXT,
  author TEXT NOT NULL,
  likes INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============ 雷达刊期表 ============
CREATE TABLE IF NOT EXISTS radar_issues (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  issue INTEGER NOT NULL UNIQUE,
  title TEXT NOT NULL,
  date TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============ 雷达条目表 ============
CREATE TABLE IF NOT EXISTS radar_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  issue_id UUID NOT NULL REFERENCES radar_issues(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0
);

-- ============ 资讯表 ============
CREATE TABLE IF NOT EXISTS news (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  date TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============ 入驻申请表 ============
CREATE TABLE IF NOT EXISTS registrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT NOT NULL,
  identity_type TEXT NOT NULL,
  business_type TEXT NOT NULL,
  project_name TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============ 索引 ============
CREATE INDEX IF NOT EXISTS idx_communities_city ON communities(city);
CREATE INDEX IF NOT EXISTS idx_communities_verified ON communities(verified);
CREATE INDEX IF NOT EXISTS idx_community_faqs_community_id ON community_faqs(community_id);
CREATE INDEX IF NOT EXISTS idx_products_author ON products(author);
CREATE INDEX IF NOT EXISTS idx_radar_items_issue_id ON radar_items(issue_id);
CREATE INDEX IF NOT EXISTS idx_news_category ON news(category);
CREATE INDEX IF NOT EXISTS idx_registrations_status ON registrations(status);

-- ============ RLS 策略 ============
-- 允许所有公开读取
ALTER TABLE communities ENABLE ROW LEVEL SECURITY;
ALTER TABLE community_faqs ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE radar_issues ENABLE ROW LEVEL SECURITY;
ALTER TABLE radar_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE news ENABLE ROW LEVEL SECURITY;
ALTER TABLE registrations ENABLE ROW LEVEL SECURITY;

-- 公开读取策略
CREATE POLICY "Public read communities" ON communities FOR SELECT USING (true);
CREATE POLICY "Public read community_faqs" ON community_faqs FOR SELECT USING (true);
CREATE POLICY "Public read products" ON products FOR SELECT USING (true);
CREATE POLICY "Public read radar_issues" ON radar_issues FOR SELECT USING (true);
CREATE POLICY "Public read radar_items" ON radar_items FOR SELECT USING (true);
CREATE POLICY "Public read news" ON news FOR SELECT USING (true);

-- 入驻申请仅允许插入
CREATE POLICY "Anyone can insert registrations" ON registrations FOR INSERT WITH CHECK (true);
-- OPC Group 种子数据
-- 在 Supabase SQL Editor 中运行此文件来填充初始数据

-- ============ 社区数据 ============
INSERT INTO communities (id, name, city, province, description, tags, price, verified, established, capacity, tenants, address) VALUES
('shenzhen-e-opc', '深圳E港OPC社区', '深圳', '广东', '位于深圳核心区域的OPC创业社区，提供一站式创业服务，涵盖AI、互联网、智能制造等领域。', ARRAY['AI', '智能制造', '互联网'], '¥800-2000/月', true, '2023年', 200, 85, '深圳市南山区科技园南路1号'),
('tianxin-changsha-opc', '长沙天心OPC社区', '长沙', '湖南', '长沙天心区OPC创业社区，聚焦数字创意和新媒体，为一人公司创业者提供灵活办公空间。', ARRAY['数字创意', '新媒体', '电商'], '¥600-1500/月', true, '2024年', 150, 62, '长沙市天心区芙蓉中路三段420号'),
('beijing-aispace-opc', '北京AI空间OPC社区', '北京', '北京', '专注AI领域的一人公司创业社区，与多家AI企业深度合作，提供算力和数据支持。', ARRAY['AI', '大模型', '算力'], '¥1200-3000/月', true, '2022年', 300, 120, '北京市海淀区中关村大街1号'),
('hangzhou-dream-opc', '杭州梦想OPC社区', '杭州', '浙江', '杭州梦想小镇OPC社区，电商和直播创业者的首选，配套直播设备和供应链资源。', ARRAY['电商', '直播', '供应链'], '¥700-1800/月', true, '2023年', 250, 95, '杭州市余杭区梦想小镇创业大街8号'),
('chengdu-tianfu-opc', '成都天府OPC社区', '成都', '四川', '成都天府新区OPC社区，以游戏和文创产业为特色，提供低成本创业环境。', ARRAY['游戏', '文创', '设计'], '¥500-1200/月', true, '2024年', 180, 70, '成都市天府新区天府大道南段888号'),
('shanghai-zhangjiang-opc', '上海张江OPC社区', '上海', '上海', '上海张江科学城OPC社区，聚焦生物医药和集成电路方向，提供实验室共享服务。', ARRAY['生物医药', '集成电路', '金融科技'], '¥1500-3500/月', true, '2021年', 400, 180, '上海市浦东新区张江高科技园区'),
('nanjing-jianye-opc', '南京建邺OPC社区', '南京', '江苏', '南京建邺区OPC社区，以软件和信息服务为特色，毗邻河西CBD。', ARRAY['软件', '信息服务', '金融'], '¥800-2000/月', true, '2023年', 160, 72, '南京市建邺区河西大街'),
('xian-gaoxin-opc', '西安高新OPC社区', '西安', '陕西', '西安高新区OPC社区，聚焦硬科技和航空航天领域，依托西安科教资源优势。', ARRAY['硬科技', '航空航天', '半导体'], '¥600-1500/月', true, '2023年', 140, 55, '西安市高新区科技路'),
('xiamen-software-opc', '厦门软件园OPC社区', '厦门', '福建', '厦门软件园OPC社区，面向移动互联网和游戏出海方向，配套海外发行资源。', ARRAY['移动互联网', '游戏', '出海'], '¥700-1600/月', true, '2024年', 130, 48, '厦门市思明区软件园二期'),
('suzhou-sip-opc', '苏州工业园OPC社区', '苏州', '江苏', '苏州工业园区OPC社区，聚焦纳米技术和生物医药，配套共享实验室。', ARRAY['纳米技术', '生物医药', '新材料'], '¥900-2200/月', true, '2022年', 160, 65, '苏州市工业园区独墅湖科教创新区'),
('wuhan-optical-opc', '武汉光谷OPC社区', '武汉', '湖北', '武汉光谷OPC社区，以光电子和通信技术为核心，配套产业孵化器。', ARRAY['光电子', '通信', '智能制造'], '¥600-1500/月', true, '2023年', 150, 60, '武汉市东湖高新区光谷大道'),
('guangzhou-pazhou-opc', '广州琶洲OPC社区', '广州', '广东', '广州琶洲OPC社区，聚焦数字经济和互联网创新，毗邻琶洲人工智能与数字经济试验区。', ARRAY['数字经济', '互联网', '人工智能'], '¥1000-2500/月', true, '2022年', 220, 90, '广州市海珠区琶洲大道'),
('chongqing-liangjiang-opc', '重庆两江OPC社区', '重庆', '重庆', '重庆两江新区OPC社区，以智能制造和汽车电子为特色，配套产业基金支持。', ARRAY['智能制造', '汽车电子', '物联网'], '¥500-1200/月', true, '2024年', 120, 40, '重庆市两江新区金开大道'),
('zhengzhou-longzihu-opc', '郑州龙子湖OPC社区', '郑州', '河南', '郑州龙子湖OPC社区，聚焦智慧农业和物流科技，依托河南农业大省优势。', ARRAY['智慧农业', '物流科技', '大数据'], '¥400-1000/月', true, '2024年', 110, 35, '郑州市郑东新区龙子湖智慧岛'),
('dalian-software-opc', '大连软件园OPC社区', '大连', '辽宁', '大连软件园OPC社区，面向对日软件外包和IT服务，配套日语人才资源。', ARRAY['软件外包', 'IT服务', '日语'], '¥500-1200/月', true, '2023年', 100, 42, '大连市高新园区软件园路'),
('dongguan-songshanhu-opc', '东莞松山湖OPC社区', '东莞', '广东', '东莞松山湖OPC社区，以机器人和智能硬件为特色，配套硬件供应链资源。', ARRAY['机器人', '智能硬件', '供应链'], '¥600-1400/月', true, '2023年', 130, 50, '东莞市松山湖高新技术产业开发区'),
('kunming-chenggong-opc', '昆明呈贡OPC社区', '昆明', '云南', '昆明呈贡大学城OPC社区，面向东南亚的数字贸易和跨境电商创业社区。', ARRAY['电商', '直播', '数字化'], '¥400-1000/月', false, '2024年', 90, 28, '昆明市呈贡区大学城聚贤街'),
('fuzhou-mawei-opc', '福州马尾OPC社区', '福州', '福建', '福州马尾自贸区OPC社区，数字中国和物联网方向的创业社区。', ARRAY['物联网', '数字化', '科技'], '¥500-1300/月', true, '2022年', 100, 45, '福州市马尾区江滨东大道'),
('tianjin-binhai-opc', '天津滨海OPC社区', '天津', '天津', '天津滨海新区OPC社区，聚焦港口物流和海洋经济，配套保税仓储资源。', ARRAY['港口物流', '海洋经济', '跨境电商'], '¥500-1200/月', true, '2024年', 110, 32, '天津市滨海新区于家堡金融区'),
('hefei-hitech-opc', '合肥高新OPC社区', '合肥', '安徽', '合肥高新区OPC社区，以量子信息和人工智能为特色，依托中科大科研资源。', ARRAY['量子信息', '人工智能', '集成电路'], '¥600-1500/月', true, '2023年', 140, 55, '合肥市高新区望江西路');

-- ============ 社区 FAQ ============
INSERT INTO community_faqs (community_id, question, answer, sort_order) VALUES
('shenzhen-e-opc', '入驻需要什么条件？', '持有有效的企业营业执照或个体工商户执照，项目方向符合社区产业定位。', 1),
('shenzhen-e-opc', '是否提供共享办公设施？', '社区配备共享会议室、打印机、茶水间、高速WiFi等基础设施，工位费已包含。', 2),
('shenzhen-e-opc', '最短租期是多久？', '最短租期为3个月，支持月付和季付，灵活调整。', 3),
('tianxin-changsha-opc', '有直播间可以使用吗？', '社区配备2个专业直播间，入驻企业可免费预约使用，每次2小时。', 1),
('tianxin-changsha-opc', '是否支持24小时办公？', '是的，社区提供24小时门禁，入驻企业可随时进入。', 2),
('beijing-aispace-opc', '算力资源如何获取？', '入驻企业可申请GPU算力配额，每月免费额度50小时，超出按优惠价计费。', 1),
('beijing-aispace-opc', '有哪些AI企业合作方？', '社区与多家头部AI企业建立合作关系，定期举办技术沙龙和项目对接会。', 2),
('beijing-aispace-opc', '是否支持远程入驻？', '支持虚拟入驻，在线享受社区资源和网络服务。', 3),
('hangzhou-dream-opc', '直播设备需要自备吗？', '社区提供基础直播设备（补光灯、绿幕、麦克风），专业设备需自备或租赁。', 1),
('hangzhou-dream-opc', '供应链资源如何使用？', '入驻企业可对接社区合作的供应链平台，享受优选货源和一件代发服务。', 2);

-- ============ 产品广场 ============
INSERT INTO products (id, name, description, author, likes) VALUES
('1', 'AI写作助手', '基于大模型的智能写作工具，支持中英文内容生成和优化', '李明', 128),
('2', '小程序模板工厂', '一键生成微信小程序，覆盖电商、预约、展示等场景', '张薇', 96),
('3', '智能财务管家', '面向一人公司的智能记账和税务规划工具', '王强', 85),
('4', '短视频脚本生成器', 'AI驱动的短视频脚本创作工具，支持多平台风格适配', '刘芳', 72),
('5', '远程协作白板', '轻量级在线协作白板，适合小型团队头脑风暴', '陈杰', 64),
('6', 'PetRWD', '已完成项目前后端及数据库1.0版本搭建，正在完善数据库系统', 'southport', 45);

-- ============ 雷达刊期 ============
INSERT INTO radar_issues (id, issue, title, date, summary) VALUES
('radar-32', 32, 'OPC 雷达 6月第11期', '2026年6月13日', '武汉经开区AI智能体大赛吸引400余家OPC市场主体，晋江退役老兵获运营商定制算力优惠，宁波首个中东欧AI OPC园区7月开园。本期聚焦OPC社区落地与轻创业实战案例。'),
('radar-31', 31, 'OPC 雷达 6月第10期', '2026年6月6日', '本期聚焦AI赋能一人公司的最新实践，以及多地OPC社区新政策解读。'),
('radar-30', 30, 'OPC 雷达 6月第9期', '2026年5月30日', '全国OPC创业者大会回顾，新一批认证社区名单发布。');

-- ============ 雷达条目 ============
INSERT INTO radar_items (issue_id, title, source, city, sort_order) VALUES
('radar-32', '「经开智造」全国AI智能体大赛暨车谷产业创新大走廊OPC生态大会举行', '搜狐网', '武汉', 1),
('radar-32', '打造「主题社区+订单赋能」新模式，南海构建人工智能OPC创新创业生态', '佛山+', '佛山', 2),
('radar-32', '四川遂宁出台OPC专项培育方案 打造轻量化创业新生态', '中国科技网', '遂宁', 3),
('radar-31', '「经开智造」全国AI智能体大赛暨车谷产业创新大走廊OPC生态大会举行', '搜狐网', '武汉', 1),
('radar-31', '打造「主题社区+订单赋能」新模式，南海构建人工智能OPC创新创业生态', '佛山+', '佛山', 2),
('radar-31', '四川遂宁出台OPC专项培育方案 打造轻量化创业新生态', '中国科技网', '遂宁', 3),
('radar-30', '「经开智造」全国AI智能体大赛暨车谷产业创新大走廊OPC生态大会举行', '搜狐网', '武汉', 1),
('radar-30', '打造「主题社区+订单赋能」新模式，南海构建人工智能OPC创新创业生态', '佛山+', '佛山', 2);

-- ============ 资讯 ============
INSERT INTO news (id, title, summary, date, source, category) VALUES
('1', '全国OPC社区发展白皮书2026发布', '白皮书全面梳理了全国OPC社区的发展现状、趋势和政策支持，为创业者提供权威参考。', '2026-06-12', 'OPC Group', '政策'),
('2', '一人公司税收优惠政策解读：这些减免你享受了吗？', '详解一人公司可享受的税收优惠政策，包括小规模纳税人减免、研发费用加计扣除等。', '2026-06-11', 'OPC Group', '税务'),
('3', 'AI+OPC：大模型如何赋能一人公司创业', '从内容创作到客户服务，大模型正在改变一人公司的运营方式，提升效率10倍以上。', '2026-06-10', 'OPC Group', '技术'),
('4', '深圳率先推出OPC创业者社保补贴政策', '深圳市人社局发布新政策，符合条件的OPC创业者可享受社保补贴，最高可达每月2000元。', '2026-06-09', '深圳人社', '政策'),
('5', '远程办公工具推荐：一人公司必备的10款SaaS', '从项目管理到在线支付，精选10款适合一人公司的SaaS工具，助你高效运营。', '2026-06-08', 'OPC Group', '工具');
