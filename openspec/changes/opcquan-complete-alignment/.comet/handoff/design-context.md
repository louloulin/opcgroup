# Comet Design Handoff

- Change: opcquan-complete-alignment
- Phase: design
- Mode: compact
- Context hash: 326de4324ff5c9fe25631ba39799b25cc6ba3a58940abc5cb584050e8f05370a

Generated-by: comet-handoff.sh

OpenSpec remains the canonical capability spec. This handoff is a deterministic, source-traceable context pack, not an agent-authored summary.

## openspec/changes/opcquan-complete-alignment/proposal.md

- Source: openspec/changes/opcquan-complete-alignment/proposal.md
- Lines: 1-48
- SHA256: a346719f6008358684c69e975ca4381e89244fb94eb89d978d954c651ef8ef12

```md
## Why

opc.lumosai.cc 与对标站点 opcquan.com 在 UI 交互、数据爬取完整性、内容排版三方面存在显著差距。当前站点过度偏向 AI Agent 视角，忽视了人类创业者的内容消费体验；爬取管线覆盖不完整，缺失原创报告、AI周报、城市主理人、政策库等核心内容源；数据展示停留在简单卡片列表，缺少分类归档、富文本渲染、城市维度和供需匹配等关键交互。本次改造在不改变现有路由结构的前提下，通过数据层增强、展示层优化和 UI 层打磨，让站点对齐 opcquan.com 的用户体验标准。

## What Changes

### 数据爬取增强
- 新增爬取 opcquan.com 的原创报告（REPORT 章节）、Weekly Signal（AI周报）、城市主理人数据、政策库
- 增强现有爬取：events/venues 提升数据量，radar 增加 item 级别的详细字段
- 完善 `extracted_items` → 目标表（products/news/communities/radar_issues）的自动排版/发布流程
- 添加数据去重和增量更新机制

### UI 展示优化
- 资讯页：增加原创报告 + AI周报 分区，支持富文本渲染
- 广场页：增加需求/供给 Tab 切换，城市筛选
- 雷达页：增加分类归档导航（政策/动态/赛事/案例/观点），RSS 订阅入口
- 同城页：城市主理人卡片 + 本地社群展示
- 社区页：地图视图 + 城市筛选
- 首页：增加品牌故事区，平衡 Agent 导向和人类友好

### 排版与交互
- 统一分类/标签体系（政策/技术/工具/案例/活动等）
- 爬取数据自动排版：图片、摘要、标签、来源的标准化展示
- 时间线归档：Week/Month/Year 维度的内容归档导航
- 移动端响应式优化

## Capabilities

### New Capabilities
- `crawl-pipeline-enhance`: 增强爬取管线，覆盖 opcquan.com 全部内容源（报告/周报/政策库/主理人），增加自动排版和去重
- `content-display-upgrade`: 升级内容展示：分类归档导航、富文本渲染、Tab 切换、城市筛选、时间线归档
- `ui-interaction-polish`: UI 交互打磨：品牌故事区、主理人卡片、供需匹配入口、移动端优化

### Modified Capabilities
<!-- No existing capabilities have spec-level requirement changes -->

## Impact

- `src/app/api/crawl/route.ts` — 增加爬取页面类型和 transform 逻辑
- `src/app/(main)/news/` — 增加报告/周报分区和富文本渲染
- `src/app/(main)/plaza/` — 增加需求/供给 Tab 和城市筛选
- `src/app/(main)/radar/` — 增加分类归档导航
- `src/app/(main)/local/` — 城市主理人卡片展示
- `src/app/(main)/communities/` — 城市筛选和地图视图
- `src/app/page.tsx` — 首页品牌故事区
- `src/lib/supabase/data-service.ts` — 新增数据查询方法
- `src/components/` — 新增分类导航、主理人卡片、富文本渲染等组件
- 数据库：extracted_items 表可能需要新增字段（report_type、weekly_signal_issue 等）
```

## openspec/changes/opcquan-complete-alignment/design.md

- Source: openspec/changes/opcquan-complete-alignment/design.md
- Lines: 1-111
- SHA256: 0c355a137cb2d53db2cdd6e38f3d97c13d6f1462adf82487fe8e005ff6507f85

[TRUNCATED]

```md
## Architecture Decisions

### 原则：最小改造，充分复用

所有改动遵循以下原则：
1. **不改变路由结构** — 现有 28 个页面路由保持不变
2. **不改数据库 schema** — 仅在 `extracted_items` 中利用 `normalized_json` 和 `meta` 字段承载新数据
3. **组件级改造** — 只修改页面组件内部，不改变页面间导航
4. **复用现有爬取框架** — `crawlOpcquanPage()` 框架已成熟，只需新增 page config

### 数据流

```
opcquan.com Flight Payload
        │
        ▼
  crawl/route.ts (新增 page configs)
        │
        ▼
  extracted_items (normalized_json + meta)
        │
        ▼
  auto-format pipeline (新增)
        │
        ▼
  products / news / communities / radar_issues 表
        │
        ▼
  data-service.ts (新增查询方法)
        │
        ▼
  Page Components (增强展示)
```

## Approach: 三阶段渐进

### Phase 1: 数据爬取增强（crawl-pipeline-enhance）
- 在 `crawl/route.ts` 中新增 5 个 page config：
  - `reports` — opcquan.com 原创报告（REPORT 章节）
  - `weekly-signal` — AI 周报
  - `city-ambassadors` — 城市主理人
  - `policies` — 政策库
  - `demands` — 广场需求
- 增强 `radar` config：提取 item 级别的详细字段
- 新增 auto-format pipeline：从 `extracted_items` 自动排版到目标表
- 实现增量去重：基于 `url_hash` + `source_post_id` 双重去重

### Phase 2: 内容展示升级（content-display-upgrade）
- **资讯页改造**：
  - 新增"原创报告"Tab（`report_type=REPORT`）
  - 新增"Weekly Signal"Tab（`report_type=WEEKLY_SIGNAL`）
  - 报告卡片支持富文本摘要（Markdown 渲染）
- **广场页改造**：
  - 新增"产品"和"需求"Tab 切换
  - 新增城市下拉筛选
  - 产品卡片增加 tags/bio 展示
- **雷达页改造**：
  - 侧边栏：分类归档（政策/动态/赛事/案例/观点）
  - 每期详情：按分类分组的 item 列表
  - RSS 订阅链接
- **同城页改造**：
  - 城市主理人卡片（头像/bio/skills/社群入口）
  - 按城市分组展示

### Phase 3: UI 交互打磨（ui-interaction-polish）
- **首页**：在 Hero 下方增加"品牌故事"区（与 opcquan.com 对齐）
- **社区页**：城市筛选 + 统计图表
- **移动端**：响应式优化 Tab 切换和筛选交互
- **SEO**：补充 keywords/og/twitter/baidu 元数据

## Component Architecture

```
src/
├── components/
│   ├── home/
│   │   └── brand-story.tsx          (新增) 品牌故事区
│   ├── news/
│   │   ├── report-card.tsx          (新增) 报告卡片
│   │   └── weekly-signal-card.tsx   (新增) AI周报卡片
```

Full source: openspec/changes/opcquan-complete-alignment/design.md

## openspec/changes/opcquan-complete-alignment/tasks.md

- Source: openspec/changes/opcquan-complete-alignment/tasks.md
- Lines: 1-72
- SHA256: 86f11b5e2945c39979b074a9ae2aa2548c830e6f98cf176d84c50798785a8803

```md
## Phase 1: 数据爬取增强（crawl-pipeline-enhance）

### 1.1 新增爬取页面配置
- [ ] 1.1.1 `reports` page config：爬取 opcquan.com 原创报告（REPORT 章节），提取 title/author/date/summary/content
- [ ] 1.1.2 `weekly-signal` page config：爬取 AI 周报，提取 issue/date/summary/signals[]
- [ ] 1.1.3 `city-ambassadors` page config：爬取同城页城市主理人，提取 name/city/bio/skills/tags
- [ ] 1.1.4 `policies` page config：爬取政策库，提取 title/region/category/content
- [ ] 1.1.5 `demands` page config：爬取广场需求，提取 title/description/city/category
- [ ] 1.1.6 增强 `radar` page config：提取 item 级别的 category/type 字段

### 1.2 自动排版管道
- [ ] 1.2.1 实现 `autoFormatItem()` 函数：从 extracted_items 自动排版到目标表（products/news/communities/radar_issues）
- [ ] 1.2.2 实现质量评分阈值：quality_score >= 0.7 自动发布，否则进入 review_queue
- [ ] 1.2.3 实现增量去重：url_hash + source_post_id 双重检查
- [ ] 1.2.4 添加 image URL 下载/缓存机制（避免外部图片 404）

### 1.3 爬取验证
- [ ] 1.3.1 本地测试：POST /api/crawl 触发所有新增 page types，验证数据写入 extracted_items
- [ ] 1.3.2 验证自动排版管道正确写入目标表
- [ ] 1.3.3 验证去重逻辑（重复爬取不产生重复数据）

## Phase 2: 内容展示升级（content-display-upgrade）

### 2.1 资讯页改造
- [ ] 2.1.1 新增 `report-card.tsx` 组件：报告卡片（支持富文本摘要、作者、日期）
- [ ] 2.1.2 新增 `weekly-signal-card.tsx` 组件：AI周报卡片（issue 号、signals 列表）
- [ ] 2.1.3 修改 `news/page.tsx`：增加"原创报告"和"Weekly Signal"两个 Tab/分区
- [ ] 2.1.4 新增 `rich-text.tsx` 组件：Markdown 渲染（使用 react-markdown 或简化的 markdown-to-jsx）

### 2.2 广场页改造
- [ ] 2.2.1 新增 `tab-switcher.tsx` 组件：产品/需求 Tab 切换
- [ ] 2.2.2 新增 `city-filter.tsx` 组件：城市下拉筛选
- [ ] 2.2.3 修改 `plaza/page.tsx`：集成 Tab 切换 + 城市筛选
- [ ] 2.2.4 产品卡片增强：显示 tags、bio/skills、来源标注

### 2.3 雷达页改造
- [ ] 2.3.1 新增 `category-nav.tsx` 组件：侧边栏分类归档导航（政策/动态/赛事/案例/观点）
- [ ] 2.3.2 修改 `radar/page.tsx`：集成分类导航，每期按分类分组展示 items
- [ ] 2.3.3 修改 `radar/[id]/page.tsx`：详情页按分类展示 items
- [ ] 2.3.4 添加 RSS 订阅链接

### 2.4 同城页改造
- [ ] 2.4.1 新增 `ambassador-card.tsx` 组件：城市主理人卡片（头像/bio/skills/社群入口）
- [ ] 2.4.2 修改 `local/page.tsx`：按城市分组展示主理人卡片
- [ ] 2.4.3 接入 data-service 获取城市主理人数据

### 2.5 社区页增强
- [ ] 2.5.1 修改 `communities/page.tsx`：添加城市筛选
- [ ] 2.5.2 添加社区统计图表（城市分布、类型分布）

## Phase 3: UI 交互打磨（ui-interaction-polish）

### 3.1 首页品牌故事
- [ ] 3.1.1 新增 `brand-story.tsx` 组件：品牌故事区（与 opcquan.com 对齐的定位描述）
- [ ] 3.1.2 修改 `page.tsx`：在 Hero 下方集成品牌故事区
- [ ] 3.1.3 调整首页布局：平衡 Agent 导向和人类友好内容

### 3.2 SEO 优化
- [ ] 3.2.1 补充 keywords 元数据
- [ ] 3.2.2 补充 og:image/og:type/twitter:card 等社交元数据
- [ ] 3.2.3 添加百度站点验证

### 3.3 移动端优化
- [ ] 3.3.1 优化 Tab 切换在移动端的交互（滑动切换）
- [ ] 3.3.2 优化筛选组件在移动端的展示（底部抽屉/弹出层）
- [ ] 3.3.3 优化分类导航在移动端的折叠交互

### 3.4 最终验证
- [ ] 3.4.1 `pnpm build` Web SSR 构建成功，无新增 TSC 错误
- [ ] 3.4.2 `pnpm build:app` Capacitor 静态导出构建成功
- [ ] 3.4.3 7 个主要页面（首页/资讯/广场/雷达/同城/社区/搜索）HTTP 200
- [ ] 3.4.4 数据展示验证：资讯页报告/周报分区、广场 Tab 切换、雷达分类导航、同城主理人卡片
```

## openspec/changes/opcquan-complete-alignment/specs/content-display-upgrade/spec.md

- Source: openspec/changes/opcquan-complete-alignment/specs/content-display-upgrade/spec.md
- Lines: 1-48
- SHA256: 63423c2fc82b95058d89021eae17df7e55ad5eeffeb1bace7892e9f0f46ea46c

```md
## content-display-upgrade

### Requirement: 资讯页增强展示
系统 SHALL 在资讯页支持"原创报告"和"Weekly Signal"两个分区，报告卡片支持富文本摘要渲染。

#### Scenario: 查看原创报告
- **GIVEN** 数据库中有 report_type=REPORT 的记录
- **WHEN** 用户访问 /news 并切换到"原创报告"Tab
- **THEN** 展示原创报告列表，包含标题/作者/日期/富文本摘要

#### Scenario: 查看 AI 周报
- **GIVEN** 数据库中有 report_type=WEEKLY_SIGNAL 的记录
- **WHEN** 用户访问 /news 并切换到"Weekly Signal"Tab
- **THEN** 展示周报列表，包含期号/日期/signals 列表

### Requirement: 广场页供需匹配
系统 SHALL 在广场页支持"产品"和"需求"Tab 切换，以及城市下拉筛选。

#### Scenario: 切换需求Tab
- **GIVEN** 数据库中有需求（DEMAND）类型的记录
- **WHEN** 用户访问 /plaza 并切换到"需求"Tab
- **THEN** 展示需求列表，包含标题/描述/城市/分类

#### Scenario: 城市筛选
- **GIVEN** 广场页有产品/需求列表
- **WHEN** 用户选择某个城市（如"深圳"）
- **THEN** 列表过滤只显示该城市的产品/需求

### Requirement: 雷达页分类归档
系统 SHALL 在雷达页提供侧边栏分类归档导航，支持按政策/动态/赛事/案例/观点分类浏览。

#### Scenario: 按分类筛选
- **GIVEN** 雷达页显示最新一期内容
- **WHEN** 用户点击侧边栏"政策动向"分类
- **THEN** 雷达页面滚动到政策分类区域，高亮该分类的 items

#### Scenario: RSS 订阅入口
- **GIVEN** 雷达页加载完成
- **WHEN** 用户查看页面
- **THEN** 页面显示 RSS 订阅链接

### Requirement: 同城页主理人展示
系统 SHALL 在同城页按城市分组展示城市主理人卡片，包含头像/bio/skills/社群入口。

#### Scenario: 查看主理人信息
- **GIVEN** 数据库中有城市主理人数据
- **WHEN** 用户访问 /local
- **THEN** 页面按城市分组展示主理人卡片，每个卡片包含姓名/城市/bio/skills
```

## openspec/changes/opcquan-complete-alignment/specs/crawl-pipeline-enhance/spec.md

- Source: openspec/changes/opcquan-complete-alignment/specs/crawl-pipeline-enhance/spec.md
- Lines: 1-40
- SHA256: 0517e44427ec29e5010efdf3be933a23495d11060dc128855e5e9a887450cb68

```md
## crawl-pipeline-enhance

### Requirement: 增强爬取页面类型
系统 SHALL 支持爬取 opcquan.com 的以下新增页面类型：
- **reports**：原创报告（REPORT 章节），提取 title/author/date/summary/content
- **weekly-signal**：AI 周报，提取 issue/date/summary/signals[]
- **city-ambassadors**：城市主理人，提取 name/city/bio/skills/tags
- **policies**：政策库，提取 title/region/category/content
- **demands**：广场需求，提取 title/description/city/category

#### Scenario: 爬取原创报告
- **GIVEN** opcquan.com 有原创报告内容
- **WHEN** POST /api/crawl with `{"pages": ["reports"]}`
- **THEN** 报告数据被提取并写入 extracted_items（target_type=report）

#### Scenario: 爬取 AI 周报
- **GIVEN** opcquan.com 有 Weekly Signal 内容
- **WHEN** POST /api/crawl with `{"pages": ["weekly-signal"]}`
- **THEN** 周报数据被提取并写入 extracted_items（target_type=weekly_signal）

### Requirement: 自动排版管道
系统 SHALL 实现 autoFormatItem() 函数，将 extracted_items 中 quality_score >= 0.7 的数据自动发布到目标表。

#### Scenario: 高置信度自动发布
- **GIVEN** extracted_items 中有 quality_score >= 0.7 的记录
- **WHEN** auto-format pipeline 执行
- **THEN** 记录被自动排版并插入目标表（products/news/communities/radar_issues）

#### Scenario: 低置信度进入审核
- **GIVEN** extracted_items 中有 quality_score < 0.7 的记录
- **WHEN** auto-format pipeline 执行
- **THEN** 记录进入 review_queue 等待人工审核

### Requirement: 增量去重
系统 SHALL 基于 url_hash + source_post_id 双重检查实现增量去重。

#### Scenario: 重复爬取不产生重复数据
- **GIVEN** extracted_items 中已存在 url_hash 为 X 的记录
- **WHEN** 再次爬取相同 URL 的内容
- **THEN** 不产生新的 extracted_items 记录
```

## openspec/changes/opcquan-complete-alignment/specs/ui-interaction-polish/spec.md

- Source: openspec/changes/opcquan-complete-alignment/specs/ui-interaction-polish/spec.md
- Lines: 1-38
- SHA256: 8891eaa290a30043264fd3cc800d8c5a23048ad470a963c461637c0a9fa9937a

```md
## ui-interaction-polish

### Requirement: 首页品牌故事区
系统 SHALL 在首页 Hero 区下方展示品牌故事区，平衡 Agent 导向和人类友好的内容呈现。

#### Scenario: 品牌故事展示
- **GIVEN** 用户访问首页
- **WHEN** 页面加载完成
- **THEN** Hero 下方显示品牌故事区，包含 OPC Group 的定位描述和核心价值主张

### Requirement: SEO 元数据完善
系统 SHALL 补充 keywords、og:image、og:type、twitter:card 等社交元数据。

#### Scenario: 搜索引擎抓取
- **GIVEN** 搜索引擎爬虫访问页面
- **WHEN** 解析 HTML head
- **THEN** 包含 keywords、og:title、og:description、og:image、twitter:card 等元数据标签

### Requirement: 移动端交互优化
系统 SHALL 优化 Tab 切换和筛选组件在移动端的交互体验。

#### Scenario: 移动端 Tab 滑动
- **GIVEN** 用户在移动端访问广场页
- **WHEN** 用户在 Tab 区域左右滑动
- **THEN** Tab 内容跟随切换（支持触摸滑动）

#### Scenario: 移动端筛选展开
- **GIVEN** 用户在移动端查看筛选组件
- **WHEN** 用户点击筛选按钮
- **THEN** 筛选选项以底部弹出层形式展示

### Requirement: 社区页城市筛选
系统 SHALL 在社区页提供城市筛选功能。

#### Scenario: 按城市筛选社区
- **GIVEN** 社区页加载完成
- **WHEN** 用户选择城市"北京"
- **THEN** 列表仅展示北京地区的 OPC 社区
```

