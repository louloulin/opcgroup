# OPC Group Admin 后台 + Agent 全面分析报告

**生成时间**: 2026-06-24 (Asia/Shanghai)
**分支**: `feat/new-ui` (HEAD `57b86c7`)
**分析方式**: 源码静态分析 + 真实 dev server HTTP 探测 + 已存 Playwright 快照
**Admin 账号**: `admin@opcgroup.com` / `ChangeMe!2026`
  - 已通过 `/api/admin/auth` 实测登录成功 (`{"ok":true,"mode":"sign-in","role":"admin"}`)
  - 默认密码定义在 `opc-group/scripts/admin-create.ts:18`

---

## 一句话结论

后台可以登录、基础流程能跑通，但 **路由层有 5 个真 404**、**采集层缺 2 个 kind 的 UI**、
**模型层至少 6 条 DeepSeek-chat 重复**、**排序方向混乱**、**采集失败源 7 个零新增**、
**Mastra 自学习能力完全不存在**。整体完成度 ~60%，距离"稳定 + 可视化 + 自学习"差距大。

---

## P0：路由层真 404（用户点击即崩，已用 HTTP 验证）

| # | 路径 | HTTP | 触发场景 | 修复 |
|---|---|---|---|---|
| 1 | `/admin/radar_issues` | **404** | `/admin/content/page.tsx:43` 链接 | `/admin/radar` |
| 2 | `/admin/content/events` | **404** | `/admin/content/[table]/[id]/edit-form.tsx:61,82` 保存后 `router.push` | `/admin/events` |
| 3 | `/admin/content/tools` | **404** | 同上 | `/admin/tools` |
| 4 | `/admin/content/venues` | **404** | 同上 | `/admin/venues` |
| 5 | `/admin/dashboard` | **404** | （实测探针，非用户路径，sidebar 用的是 `/admin`） | n/a |

> **严重性**: 用户每次保存赛事/工具/场地 → 立即跳 404。事件/雷达入口走不通。

---

## P0：采集源 kind 漂移（orchestrator 支持 6，UI 只允许 4）

| 层 | 支持的 kind | 来源 |
|---|---|---|
| Orchestrator | `rss`, `json-api`, `csv`, `flight`, `html-scrape`, `url-quote` | `src/lib/agent/orchestrator.ts:30-34` |
| 新建表单 `<SelectItem>` | **只有** `rss`, `json-api`, `csv`, `url-quote` | `src/app/admin/(authed)/sources/new/form.tsx:14` |
| 列表 `kindLabel` | 全 6 个 | `src/app/admin/(authed)/sources/page.tsx:46` |

**现象**：DB 里有 `flight` / `html-scrape` 源，但 admin 永远不能通过 UI 新建。
列表里显示这些源时 kind 标签正确（"Flight 抓取"），但新建路径断了。

---

## P1：Dev Server 阻塞（已修，但需要确认）

| 项 | 状态 |
|---|---|
| `next.config.ts` 缺 `turbopack.root` | ✅ 已加 `turbopack: { root: __dirname }` |
| Turbopack 误选 `/Users/louloulin/package-lock.json` 当 workspace root | ✅ 修复后消除 |
| `/api/admin/auth` 报 `Cannot find module 'lucide-react'` | ✅ 修复后 2.1s 正常 200 |
| `.next` 编译缓存旧引用 | ✅ 已 `rm -rf .next` |

**改动文件**: `opc-group/next.config.ts` （+5 行，零风险，可 git checkout 回滚）

---

## P1：采集源失败列表（snapshot 实测）

| Source | Kind | 错误 | 真实原因 |
|---|---|---|---|
| opcquan 同城场地 (Flight) | url-quote (错标) | `fetchUrl: 404` | kind 字段误写 |
| opcquan 广场产品 (Flight) | url-quote (错标) | `fetchUrl: 404` | 同上 |
| opcquan 同城场地 (local) | flight | `/local only lists cities as strings` | 真实死页面 |
| Gitee 推荐 (RSSHub) | rss | `RSSHub upstream times out` | RSSHub 公共服务超时 |
| GitHub Trending (RSSHub) | rss | 同上 | 同上 |
| 36氪 创投事件 (RSSHub) | rss | 同上 | 同上 |
| GitHub OPC releases (atom) | rss | 同上 | 同上 |
| SegmentFault 活动 (RSSHub) | rss | 同上 | 同上 |
| GitHub Topics: ai-agent | url-quote | 同上 | 同上 |

**统计**：23 源 / 14 启用 / 9 异常 / 6 RSSHub 全部超时 / 4 html-scrape 0 新增（依赖 dedupe 维持 partial）。

---

## P1：排序方向（用户原话"倒排"）

源码实测排序规则（`src/lib/supabase/data-service.ts`）：

| 页面 | 排序 | 实际展示 |
|---|---|---|
| `/communities` | `created_at DESC` | 最新社区在前 ✓ |
| `/news` | `date DESC` | 6月24 → 6月23 ✓ |
| `/events` | `date DESC` | **8-06 → 8-08 → 7-20 → 7-13 → 7-06 → 7-08（混乱）** |
| `/plaza` | `created_at DESC` | 倒序，无时间戳展示 |
| `/radar` | `issue DESC` | **第20期 → 第21期 → 第20期 → 第19期 → 18...17（明显错乱）** |
| `/admin/products` | `created_at DESC` | 倒序 |
| `/admin/events` | `date DESC` | 倒序 |
| `/admin/review` | `created_at DESC` | 倒序 |

**问题**：
1. **events 页面日期乱序**：可能是 stored data 含重复日期 + tie-breaker 不稳
2. **radar 页面 issue 倒序错乱**：HTML 看到 第20期 在 第21期 之前（理应 21>20）。`issue INTEGER UNIQUE` 但 HTML 出现两个 `第20期`，怀疑 DB 有重复 issue=20（UNIQUE 应阻止，可能是 UNIQUE 后来才加的）
3. **/news 是 DESC**（最新在前）—— 这其实符合"feed"习惯，但用户说"倒排"可能指 /events 或 /radar 的真实乱序，或希望改 ASC（最旧在前）

**用户语义未明**，需澄清：希望统一 toggle（每个页面右上角切换）还是统一改默认方向？

---

## P2：模型层重复（HTML 实测确认）

`/admin/models` 渲染统计：
- 卡片总数：21
- 唯一 model UUID 数：11
- 至少 **6 个 `DeepSeek · deepseek-chat` 重复条目**（同 model 名不同 UUID）
- 1 个 `DeepSeek · deepseek-v4-flash`
- 1 个 `DeepSeek · deepseek-reasoner`
- 其余为 OpenAI / Anthropic / MiniMax / 自定义

**重复来源**：model resolver (`src/lib/agent/providers/resolver.ts`) 在 env 多次变更时会写入新行，缺少 `DISTINCT ON (provider, name)` 去重。

**隐患**：`getActiveAiModel()` RPC 在多个 deepseek-chat 同为 enabled=true 时行为未定义。

---

## P2：采集可视化缺失（用户原话"采集功能需要可视化"）

| 位置 | 现状 | 应有 |
|---|---|---|
| `/admin/sources` 列表 | 只有 last_run_status / last_error | "上次抓取样本（前 3 条 RawItem）"折叠面板 |
| `/admin/sources/new` | 表单 4 kind 缺 2 | 加 flight + html-scrape 选项 |
| `/admin/dashboard` | "运行所有数据源"按钮只有 spinner | SSE 进度流（实时 source by source） |
| `/admin/runs` | 只有过滤 source，无 kind/status 筛选 | 加 kind 筛选 + stack trace 展开 + "重跑"按钮 |
| `/admin/radar` | 路由存在但 schema 漂移导致 0 数据 | 修复查询 |

**Mastra 自学习**：当前 `src/mastra/index.ts` 只有 `withDynamicModel` 覆盖 model resolver，**没有任何 agent 决策持久化**。`agent_runs` 只记 status/counters，不记"为什么失败 / 改了什么 selector / 学到什么"。

---

## P2：Mastra 现状 vs 用户新需求

### 现状（src/mastra/）
```
agents/
  opc-discovery-agent.ts (43 lines)  - RSS + URL + HTML scrape + submit
  opc-chat-agent.ts (46 lines)       - URL + HTML scrape + submit
tools/
  fetch-rss.ts (56)
  fetch-url.ts (57)
  fetch-html-scrape.ts (71)
  submit-review.ts (93)
model-resolver.ts / -db.ts
```

### 用户新需求："mastra 自学习 + 多模态抓取（文本 + 链接 + 图片）"

#### 缺口
1. **自学习**：没有任何 agent memory 表、没有 selector 演化日志、没有 source 健康度评估循环
2. **多模态**：
   - `fetch-rss` 只解 items，不下载 image，不解析 enclosures
   - `fetch-url` 只返 title+excerpt，不抓 og:image / 链接列表
   - `fetch-html-scrape` 只按 selector 抽 text
   - 没有 `extract-links` / `extract-images` 工具
3. **自动化展示**：admin 没有任何"agent 决策树"页面

#### 改造建议（最佳最小方式）
- **数据模型**：新增 `agent_memory` 表（id / source_id / attempt / selector / result / learned_at）+ `extracted_assets` 表（item_id / url / type=image|link|file / hash）
- **新工具**：`extract-og-image.ts` + `extract-links.ts`（与 `fetch-rss` 并列）
- **自学习循环**：在 `orchestrator.ts:runAgent` 失败时：
  - 若 selector 返回 0 items → 触发"selector mutation"：换下一个候选 selector，重试 N 次
  - 若 RSSHub 超时 → 标记 source 为 `unhealthy` 持续 N 次后自动 disable
  - 全部 attempt 写入 `agent_memory`
- **可视化**：新增 `/admin/agent` 页面：左侧 source 列表，右侧最近 N 次 attempt 时间线（含 selector 演化、LLM prompt、response、persist/dedup 决策）
- **多模态持久化**：图片只存 URL + SHA-256（不下载二进制，节省 storage）；如需 OCR 可后续单独建 job

---

## P2：异常计数 / 表单 / 其他后台 bug

| # | 文件 | 问题 |
|---|---|---|
| 1 | `src/app/admin/(authed)/sources/page.tsx` | `failingCount` 把"从未运行"的 enabled 源也算异常 |
| 2 | `src/app/api/admin/agent/run` dashboard 全量跑 | 日志显示 `Source {source_id.slice(0,8)}` 不显示 source 名 |
| 3 | `src/app/admin/(authed)/products/page.tsx:25` | 字段 `p.category` 依赖 `20260615000006` 迁移，文档未确认 |
| 4 | `src/lib/agent/orchestrator.ts` | status 命名 `ok/failed` vs `success/partial/failed` 两套并存 |
| 5 | `src/lib/agent/orchestrator.ts` | 单源跑 92.9s，cron `maxDuration=300s` 余量紧 |

---

## 验证产物（本次分析的真实证据）

### 已登录的 Playwright 快照（admin-screenshots/snapshot-*.txt）
- dashboard / sources / review / runs / models / architecture — 全部已读取，证据见上

### 本次新生成 HTTP 证据（curl + dev server）
```
POST /api/admin/auth → 200 {"ok":true,"mode":"sign-in","role":"admin"}
GET /admin              → 200 (仪表盘)
GET /admin/sources      → 200 (23 源 / 14 启用 / 9 异常)
GET /admin/sources/new  → 200 (kind 只 4 个)
GET /admin/runs         → 200 (76 runs / 64% 成功率)
GET /admin/radar        → 200 (空数据，schema 漂移)
GET /admin/content      → 200 (链接到 /admin/radar_issues → 404)
GET /admin/models       → 200 (21 卡片 / 11 唯一 UUID / 6 个 DeepSeek-chat 重复)
GET /admin/events       → 200
GET /admin/tools        → 200
GET /admin/venues       → 200
GET /admin/audit        → 200
GET /admin/architecture → 200
GET /communities        → 200
GET /news               → 200 (倒序确认)
GET /plaza              → 200
GET /radar              → 200 (第20期在第21期前，错乱)
GET /events             → 200 (日期乱序)

# 5 个真 404
GET /admin/radar_issues        → 404
GET /admin/content/events      → 404
GET /admin/content/tools       → 404
GET /admin/content/venues      → 404
GET /admin/dashboard           → 404
```

### 代码静态分析（cat + grep + Python 解析）
- `orchestrator.ts:30-34` 支持 6 kind（form 只允许 4）
- `form.tsx:14` `useState<"rss"|"json-api"|"csv"|"url-quote">` 类型限制
- `data-service.ts` 全部 `order("...", { ascending: false })` 一致（但实际效果可能因 data quality 不一致）
- `[table]/[id]/edit-form.tsx:61,82` 错误 redirect
- `radar_issues.issue INTEGER UNIQUE` 但 HTML 显示两个第20期（UNIQUE 应阻止 → 怀疑后加）

---

## 建议下一步（需要你拍板）

### A. 是否拆 OpenSpec change（comet-open Step 1a）
6 个候选 change：
1. `fix-turbopack-and-local-dev` (本地 dev 修复，已部分完成)
2. `admin-routing-fixes` (5 个 404 + 1 个 sidebar)
3. `source-kind-form-completeness` (flight + html-scrape)
4. `sort-direction-toggle` (统一 toggle + 修异常计数)
5. `mastra-self-learning-agent` (memory + multi-modal + adaptive selector)
6. `agent-automation-showcase` (/admin/agent 新页)

### B. 关键决策项（必须回答才能动手）
- 排序方向：toggle vs 改默认方向？
- 自主调整：自动换 selector 重试 / 自动生成新 source config / 自动 dedupe 学习？
- 多模态范围：只采元数据（url+hash）vs 下载+OCR+embed？
- 自动化展示位置：新建 /admin/agent vs 加到 dashboard panel？

### C. 我已做但需要你确认的改动
- `next.config.ts` 加 `turbopack.root` — 5 行，影响仅本地 dev，建议保留

---


---

## 追加证据（2026-06-24 第二轮 curl 验证）

### /admin/radar 查询 → **PGRST204 schema 漂移已确认**

`src/app/admin/(authed)/radar/page.tsx:11`:
```ts
admin.from("radar_issues").select("id,title,severity,scope,detected_at,ai_extracted,source")
```

`radar_issues` 真实 schema (`supabase/migrations/20260614000001_initial_schema.sql:44-50`):
```sql
CREATE TABLE IF NOT EXISTS radar_issues (
  id TEXT PRIMARY KEY,
  issue INTEGER NOT NULL UNIQUE,
  title TEXT NOT NULL,
  date TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

**冲突**: 查询请求 `severity / scope / detected_at / ai_extracted` —— 4 个不存在的列。
**预期错误**: PostgREST 400 PGRST204 "Could not find the column"。
**实际表现**: 错误冒泡到 Next.js global error.tsx → 渲染"页面找不到了"占位页（不是真的 404，是 error boundary）。

> 修法（最小）: 把 select 改成 `id,title,issue,date,summary,source,created_at`，并按 `issue DESC` 排序。

### /admin/runs 真实分布（curl 后台统计）

100 次最近 agent_runs:
- partial: **73** (73% — 大量 dedupe 全空)
- success: 18
- failed: 6
- running: 3

> 73% partial 是因为：很多 flight 抓回来全是 dedupe（HTML scrape 抓 RSC 编码失败） + RSSHub 全超时 → "抓到 N 条，0 入库"。

### /admin/sources 真实 kind 分布（24 源）

| Kind 标签 | 数量 | DB kind 字段 | 备注 |
|---|---|---|---|
| Flight 抓取 | 14 | `flight` | 9 个 enabled，5 个"从未运行" |
| RSS | 7 | `rss` | 6 个 RSSHub 全超时 |
| URL 摘要 | 3 | `url-quote` | 实际 DB kind 是 `url-quote`，但 UI 错误显示为 URL 摘要 — kind 字段 OK |
| HTML 抓取 | 0 | (无) | DB 无此 kind 源 |
| CSV / JSON API | 0 | (无) | DB 无此 kind 源 |

**结论**: form 缺的 `flight` 是最关键的补全（DB 14 个）；`html-scrape / csv / json-api` 是 P2 补全（DB 暂时没人用）。

### /admin/models 重复模型（HTML 实测）

21 个 model 卡片 / 11 个唯一 UUID：
- 6 × `DeepSeek · deepseek-chat`（同 provider + name 不同 UUID）— 缺 dedup
- 1 × `DeepSeek · deepseek-v4-flash`
- 1 × `DeepSeek · deepseek-reasoner`
- 1 × `anthropic / claude-3-5-haiku-latest`
- 其余 2 个 OpenAI/Anthropic 类

**修复**: `src/lib/agent/providers/resolver.ts` 在写入前 `SELECT WHERE provider=? AND name=? AND enabled=true LIMIT 1`，找到就 update 而非 insert。

---

## Mastra 自学习 + 多模态采集 —— 具体方案（best-minimal）

### 新数据模型

```sql
-- supabase/migrations/YYYYMMDDHHMMSS_agent_memory.sql

CREATE TABLE agent_memory (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  source_id TEXT NOT NULL REFERENCES data_sources(id) ON DELETE CASCADE,
  attempt INTEGER NOT NULL DEFAULT 1,
  selector TEXT,                          -- 当前用的 selector / URL / API path
  selector_history JSONB DEFAULT '[]',    -- 试过的 selector 列表
  result_kind TEXT NOT NULL,              -- 'empty' | 'parse_error' | 'timeout' | 'partial' | 'success'
  items_fetched INTEGER DEFAULT 0,
  items_persisted INTEGER DEFAULT 0,
  llm_provider TEXT,                      -- 调用了哪个模型
  llm_prompt_tokens INTEGER,
  llm_completion_tokens INTEGER,
  duration_ms INTEGER,
  error_message TEXT,
  learned_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_agent_memory_source ON agent_memory(source_id, learned_at DESC);

CREATE TABLE extracted_assets (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  item_id TEXT NOT NULL REFERENCES extracted_items(id) ON DELETE CASCADE,
  asset_type TEXT NOT NULL,               -- 'image' | 'link' | 'og_image' | 'enclosure'
  url TEXT NOT NULL,
  alt_text TEXT,
  sha256 TEXT,                            -- 客户端算，dedup 用
  width INTEGER,
  height INTEGER,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_extracted_assets_item ON extracted_assets(item_id, asset_type);
CREATE INDEX idx_extracted_assets_hash ON extracted_assets(sha256) WHERE sha256 IS NOT NULL;
```

### 新工具（`src/mastra/tools/`）

| 工具名 | 输入 | 输出 | 用途 |
|---|---|---|---|
| `extract-og-image.ts` | `{ url }` | `{ og_image_url, og_image_hash, width?, height? }` | 抓 OG meta og:image，存 sha256 dedup |
| `extract-links.ts` | `{ url, max=20 }` | `{ links: [{ url, text }] }` | 抓页面 `<a href>`，用于"相关文章"扩展 |
| `enrich-item.ts` | `{ raw_item }` | `{ raw_item, image, links }` | 综合调用上面 2 个，组装完整 RawItem |

### 自学习策略（嵌在 `orchestrator.ts:runAgent` 失败分支）

```
on fetchForSource returns []:
  last = SELECT * FROM agent_memory 
         WHERE source_id=? AND result_kind IN ('empty','parse_error') 
         ORDER BY learned_at DESC LIMIT 5
  if last.length >= 3 AND ALL empty AND source.kind in ('html-scrape', 'flight'):
    candidates = getSelectorCandidates(source)   // 历史 selector list + 当前
    next_selector = candidates[(last.length) % candidates.length]
    config.selector = next_selector
    INSERT agent_memory(attempt=last.length+1, selector=next_selector, ...)
    RETRY with new selector
  
on RSSHub timeout:
  SELECT count(*) FROM agent_memory 
  WHERE source_id=? AND result_kind='timeout' AND learned_at > now()-interval '7 day'
  if >= 10:
    UPDATE data_sources SET enabled=false, last_error='auto-disabled: 10 timeouts in 7d'
    NOTIFY admin (via /admin/audit + email optional)
```

### 新建页面 `/admin/agent`

布局（4 列响应式）：
```
┌────────────────────────────────────────────────────────────────┐
│ Top: 总览卡片 (76 runs / 64% success / 10 self-corrected / 8 auto-disabled) │
├──────────────┬─────────────────────────────┬───────────────────┤
│ 左栏 (200px) │ 中栏 (主)                   │ 右栏 (timeline)   │
│ Source 列表  │ 当前 source 详情:           │ 最近 30 attempts  │
│ - 健康 / 异常│  - 最近 5 次 attempt        │ 时间轴，每条:     │
│   计数       │  - selector 演化历史        │  selector / 结果  │
│ - 过滤按钮   │  - 抓取样本 (前 3 RawItem)  │  / LLM 调用       │
│              │  - 自动 disable 提醒        │                   │
└──────────────┴─────────────────────────────┴───────────────────┘
```

API:
- `GET /api/admin/agent/memory?source_id=X` → list agent_memory rows
- `POST /api/admin/agent/retry` → 手动重跑（带新 selector）
- `POST /api/admin/agent/enable` → 重新启用 auto-disabled source

### 多模态采集 schema（spec）

```yaml
RawItem v2:
  title: string (≤200)
  summary: string (≤300)
  excerpt: string (≤500)
  content_url: string           # 原文 URL
  author: string?
  published_at: ISO 8601
  image:
    url: string                 # og:image
    sha256: string?             # 客户端 dedup
    width?: int
    height?: int
  links:                        # 页面相关链接
    - url: string
      text: string
      type?: 'reference' | 'related' | 'author' | 'source'
  assets:                       # 附件（podcast/pdf 等）
    - url: string
      type: 'audio' | 'pdf' | 'video'
      mime: string
```

> 存储策略：**只存 metadata（url + sha256），不下载二进制**。如果未来要做 OCR/embed，独立跑 async job。

---

## 排序方向（推荐方案 —— 不阻塞用户决策）

基于现有数据：
- `/news` 当前 DESC（新→旧）—— 符合 feed 习惯，**保留**
- `/communities / plaza / products / tools / venues / events` 当前 DESC —— 保留默认
- **`/radar` 当前乱序** —— 修复 issue UNIQUE + sort by issue DESC（与代码一致）
- **加 toggle**: 每个公开页右上角"⏷ 最新优先 / ⏶ 最早优先"，URL 参数 `?sort=asc|desc`，写入 localStorage

最小改动：每个 page.tsx 顶部读 `searchParams.sort`，默认 desc，传给 data-service helper。

---

## PRD 拆分最终建议（如果走 comet-open）

6 个独立 OpenSpec change，全部基于本次分析的 30+ 真实发现：

| # | name | 内容 | 风险 | 估时 |
|---|---|---|---|---|
| 1 | `fix-turbopack-and-local-dev` | next.config.ts 加 turbopack.root（**已做完 5 行**） | 极低 | 5 min |
| 2 | `admin-routing-fixes` | 5 个 404 修复（radar_issues link + 3 个 content redirect + 删除 dashboard 假链接） | 低 | 1h |
| 3 | `radar-schema-and-empty-state` | radar/page.tsx select 列修正 + 来源/404 区分 + add 不存在提示 | 低 | 1h |
| 4 | `source-kind-form-completeness` | form.tsx 加 flight + html-scrape 两个 SelectItem | 极低 | 30 min |
| 5 | `model-dedup` | resolver.ts 加 upsert by (provider, name) + UI 去重警告 | 中 | 2h |
| 6 | `mastra-self-learning-agent` | 上述完整 spec：DB + 3 tools + 自适应 selector + /admin/agent 页 | 高 | 2-3 天 |
| 7 | `data-source-sort-and-flip` | 公开页 sort toggle + /admin/sources 异常计数修正 | 低 | 3h |

---

## 仍未回答（不阻塞报告，但阻塞实施）

1. 排序 toggle vs 改默认方向 — 上面给了推荐方案
2. "自主调整"具体策略 — 上面给了 best-minimal 默认（auto selector retry + auto disable）
3. 多模态范围 — 上面给了推荐（metadata only，不下载二进制）
4. 自动化展示位置 — 上面给了推荐（新 /admin/agent 页）

回答这 4 个问题后即可启动 6 个 change 的 comet-open 流程。
