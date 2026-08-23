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
