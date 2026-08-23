---
comet_change: opcquan-complete-alignment
role: technical-design
canonical_spec: openspec
---

# OPC Group × opcquan.com 全面对齐 — 技术设计文档

## 1. 方案选择：爬取增强 + 自动排版管道

**选择方案 B**：在现有 crawl pipeline 上新增 page configs + auto-format pipeline，前端从目标表读取增强数据。

**理由**：
- 充分复用 `extracted_items`（1408条）和 `review_queue` 的已有机制
- auto-format 异步执行，不增加爬取延迟
- 前端改动最小：现有 pages 已从 products/news/communities/radar_issues 读取，只需改展示组件
- 数据可追溯：extracted_items 保留原始数据，目标表保留排版后数据

## 2. 架构决策

### 2.1 数据流

```
opcquan.com Flight Payload
        │
        ▼
  crawl/route.ts (新增 5 个 page config)
        │
        ▼
  extracted_items (status=pending_review, quality_score=0.5)
        │
        ▼
  auto-format pipeline (新增 lib/agent/auto-format.ts)
        │ quality_score >= 0.7 → 自动发布
        │ quality_score < 0.7 → review_queue
        ▼
  products / news / communities / radar_issues
        │
        ▼
  Page Components (从目标表读取，增强展示)
```

### 2.2 数据库策略：零 schema 变更

利用 `extracted_items.normalized_json`（JSONB）承载扩展字段，不改表结构：

```json
{
  "category": "政策",
  "city": "深圳", 
  "source_key": "opcquan-reports",
  "report_type": "REPORT",
  "weekly_signal_issue": 2,
  "signals": [{"title": "...", "summary": "..."}],
  "skills": ["AI", "全栈开发"],
  "tags": ["企业家俱乐部", "AI项目"]
}
```

### 2.3 前端组件架构

全部新增组件在各自页面目录下，复用 shadcn/ui（Card/Badge/Button/Tabs/Select）:

```
components/
├── home/brand-story.tsx           ← 新增：品牌故事区
├── news/report-card.tsx           ← 新增：报告卡片
├── news/weekly-signal-card.tsx    ← 新增：AI周报卡片
├── plaza/tab-switcher.tsx         ← 新增：产品/需求Tab
├── plaza/city-filter.tsx          ← 新增：城市下拉筛选
├── radar/category-nav.tsx         ← 新增：分类归档侧边栏
├── local/ambassador-card.tsx      ← 新增：城市主理人卡片
└── shared/rich-text.tsx           ← 新增：Markdown渲染
```

## 3. 关键技术决策

### 3.1 富文本渲染

使用 `react-markdown` + `remark-gfm`（GitHub Flavored Markdown），配置 XSS 防护：

```tsx
// components/shared/rich-text.tsx
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

export function RichText({ content }: { content: string }) {
  return (
    <div className="prose prose-sm dark:prose-invert max-w-none">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>
        {content}
      </ReactMarkdown>
    </div>
  );
}
```

### 3.2 分类体系

统一分类映射，从 normalized_json 读取：

| source_key | 现有 category | 目标 category |
|-----------|-------------|-------------|
| opcquan-reports | — | REPORT / WEEKLY_SIGNAL |
| opcquan-news | 政策/技术/税务/工具 | 保持不变 |
| opcquan-radar | — | POLICY / COMMUNITY / EVENT / CASE / OPINION |
| opcquan-communities | community | 保持不变 |
| opcquan-ambassadors | — | AMBASSADOR |

### 3.3 auto-format pipeline 实现

```typescript
// lib/agent/auto-format.ts
async function autoFormatItem(item: ExtractedItem): Promise<void> {
  if ((item.quality_score ?? 0) < 0.7) {
    await pushToReviewQueue(item); // 低分 → 审核
    return;
  }
  
  switch (item.target_type) {
    case "report":
      await formatAsReport(item);   // → news 表，带 report_type
      break;
    case "weekly_signal":
      await formatAsWeeklySignal(item); // → news 表
      break;
    case "ambassador":
      await formatAsAmbassador(item); // → communities 表（或新表）
      break;
    case "demand":
      await formatAsDemand(item);   // → products 表，type=DEMAND
      break;
    default:
      await pushToReviewQueue(item);
  }
}
```

### 3.4 去重策略

双重去重（在 `crawl/route.ts` 已实现的基础上增强）：

```typescript
// 已有：url_hash 去重
const hash = createHash("sha256").update(r.url).digest("hex").slice(0, 32);
const { data: existing } = await admin.from("extracted_items").select("id").eq("url_hash", hash).maybeSingle();
if (existing) continue; // 去重

// 增强：source_post_id 作为备选（同一 URL 不同 query params 的场景）
```

## 4. 实施顺序

### Phase 1: 数据爬取增强（优先级最高）

1. `crawl/route.ts` — 新增 5 个 page config + 增强 radar config
2. `lib/agent/auto-format.ts` — 新建 auto-format pipeline
3. 验证：手动触发爬取 → 检查 extracted_items → 触发 auto-format → 检查目标表

### Phase 2: 内容展示升级

4. `shared/rich-text.tsx` — Markdown 渲染组件
5. `news/` — report-card + weekly-signal-card + page.tsx Tab分区
6. `plaza/` — tab-switcher + city-filter + page.tsx 改造
7. `radar/` — category-nav + page.tsx 改造
8. `local/` — ambassador-card + page.tsx 改造

### Phase 3: UI 打磨 + 验证

9. `home/brand-story.tsx` — 品牌故事区
10. SEO 元数据补充（keywords/og/twitter/baidu）
11. 移动端响应式优化
12. `pnpm build` + `pnpm build:app` 验证

## 5. 风险与缓解

| 风险 | 级别 | 缓解 |
|------|------|------|
| opcquan.com Flight 格式变化 | 中 | 每个 page config 独立 fail-fast |
| 爬取被限频 | 低 | 保持现有 Vercel Cron 频率（不增加） |
| react-markdown 包大小 | 低 | ~80KB gzipped，懒加载 |
| normalized_json 字段冲突 | 低 | 使用 namespaced keys（opcquan_*） |
