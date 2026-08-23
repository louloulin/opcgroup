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
│   ├── plaza/
│   │   ├── tab-switcher.tsx         (新增) 产品/需求Tab
│   │   └── city-filter.tsx          (新增) 城市筛选
│   ├── radar/
│   │   └── category-nav.tsx         (新增) 分类归档导航
│   ├── local/
│   │   └── ambassador-card.tsx      (新增) 城市主理人卡片
│   └── shared/
│       └── rich-text.tsx            (新增) 富文本渲染
├── lib/
│   └── supabase/
│       └── data-service.ts          (修改) 新增查询方法
└── app/api/crawl/
    └── route.ts                     (修改) 新增 page configs
```

## Risk Mitigation

| 风险 | 缓解措施 |
|------|----------|
| opcquan.com Flight 格式变化 | 每种 page config 独立 fail-fast，不影响其他页面 |
| 爬取频率被限 | 保持现有 Vercel Cron 调度，不增加频率 |
| 数据排版质量 | 人工审核队列保留，自动排版仅处理高置信度项 |
| 移动端性能 | 组件懒加载，富文本客户端渲染 |

## Non-Goals

- 不改变路由结构（不改 URL）
- 不改变数据库 schema（不迁移表结构）
- 不修改认证/权限系统
- 不修改 Marketplace 和 Admin 模块
