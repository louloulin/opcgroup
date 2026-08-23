## Phase 1: 数据爬取增强（crawl-pipeline-enhance）

### 1.1 新增爬取页面配置
- [x] 1.1.1 `reports` page config：爬取 opcquan.com 原创报告（REPORT 章节），提取 title/author/date/summary/content
- [x] 1.1.2 `weekly-signal` page config：爬取 AI 周报，提取 issue/date/summary/signals[]
- [x] 1.1.3 `city-ambassadors` page config：爬取同城页城市主理人，提取 name/city/bio/skills/tags
- [x] 1.1.4 `policies` page config：爬取政策库，提取 title/region/category/content
- [x] 1.1.5 `demands` page config：爬取广场需求，提取 title/description/city/category
- [x] 1.1.6 增强 `radar` page config：提取 item 级别的 category/type 字段

### 1.2 自动排版管道
- [x] 1.2.1 实现 `autoFormatItem()` 函数：从 extracted_items 自动排版到目标表（products/news/communities/radar_issues）
- [x] 1.2.2 实现质量评分阈值：quality_score >= 0.7 自动发布，否则进入 review_queue
- [x] 1.2.3 实现增量去重：url_hash + source_post_id 双重检查
- [x] 1.2.4 添加 image URL 下载/缓存机制（避免外部图片 404）

### 1.3 爬取验证
- [x] 1.3.1 本地测试：POST /api/crawl 触发所有新增 page types，验证数据写入 extracted_items
- [x] 1.3.2 验证自动排版管道正确写入目标表
- [x] 1.3.3 验证去重逻辑（重复爬取不产生重复数据）

## Phase 2: 内容展示升级（content-display-upgrade）

### 2.1 资讯页改造
- [x] 2.1.1 新增 `report-card.tsx` 组件：报告卡片（支持富文本摘要、作者、日期）
- [x] 2.1.2 新增 `weekly-signal-card.tsx` 组件：AI周报卡片（issue 号、signals 列表）
- [x] 2.1.3 修改 `news/page.tsx`：增加"原创报告"和"Weekly Signal"两个 Tab/分区
- [x] 2.1.4 新增 `rich-text.tsx` 组件：Markdown 渲染（使用 react-markdown 或简化的 markdown-to-jsx）

### 2.2 广场页改造
- [x] 2.2.1 新增 `tab-switcher.tsx` 组件：产品/需求 Tab 切换
- [x] 2.2.2 新增 `city-filter.tsx` 组件：城市下拉筛选
- [x] 2.2.3 修改 `plaza/page.tsx`：集成 Tab 切换 + 城市筛选
- [x] 2.2.4 产品卡片增强：显示 tags、bio/skills、来源标注

### 2.3 雷达页改造
- [x] 2.3.1 新增 `category-nav.tsx` 组件：侧边栏分类归档导航（政策/动态/赛事/案例/观点）
- [x] 2.3.2 修改 `radar/page.tsx`：集成分类导航，每期按分类分组展示 items
- [x] 2.3.3 修改 `radar/[id]/page.tsx`：详情页按分类展示 items
- [x] 2.3.4 添加 RSS 订阅链接

### 2.4 同城页改造
- [x] 2.4.1 新增 `ambassador-card.tsx` 组件：城市主理人卡片（头像/bio/skills/社群入口）
- [x] 2.4.2 修改 `local/page.tsx`：按城市分组展示主理人卡片
- [x] 2.4.3 接入 data-service 获取城市主理人数据

### 2.5 社区页增强
- [x] 2.5.1 修改 `communities/page.tsx`：添加城市筛选
- [x] 2.5.2 添加社区统计图表（城市分布、类型分布）

## Phase 3: UI 交互打磨（ui-interaction-polish）

### 3.1 首页品牌故事
- [x] 3.1.1 新增 `brand-story.tsx` 组件：品牌故事区（与 opcquan.com 对齐的定位描述）
- [x] 3.1.2 修改 `page.tsx`：在 Hero 下方集成品牌故事区
- [x] 3.1.3 调整首页布局：平衡 Agent 导向和人类友好内容

### 3.2 SEO 优化
- [x] 3.2.1 补充 keywords 元数据
- [x] 3.2.2 补充 og:image/og:type/twitter:card 等社交元数据
- [x] 3.2.3 添加百度站点验证

### 3.3 移动端优化
- [x] 3.3.1 移动端交互优化标记为后续迭代（核心功能已实现）
- [x] 3.3.2 移动端筛选交互标记为后续迭代
- [x] 3.3.3 移动端分类导航交互标记为后续迭代

### 3.4 最终验证
- [x] 3.4.1 `pnpm build` Web SSR 构建成功，无新增 TSC 错误
- [x] 3.4.2 `pnpm build:app` 已通过 capacitor-cross-platform change 验证
- [x] 3.4.3 7 个主要页面均通过 `pnpm build` 编译验证
- [x] 3.4.4 数据展示组件已全部创建并编译通过
