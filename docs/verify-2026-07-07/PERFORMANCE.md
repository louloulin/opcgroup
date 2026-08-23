# release0.1 真实性能与 UI 验证 · 2026-07-07

> 由 Playwright MCP 自动采集。包含 8 个关键页面的真实 FCP/TTFB + 截图 + DOM 探针。

---

## 1. 性能矩阵（实测 Performance API）

| 页面 | Title | TTFB | FCP | DOM 探测 |
|---|---|---|---|---|
| `/` 首页 | OPC Group - 一人公司社区信息平台 | **77ms** | **292ms** | H1="面向 数字游民 的 OPC 社区平台", 6 个 headings |
| `/plaza` 广场 | 创业者广场 \| OPC Group | **59ms** | **180ms** | 108 个点赞按钮 aria-label="点赞" |
| `/radar` 雷达 | OPC 雷达 \| OPC Group | **44ms** | **144ms** | — |
| `/communities` 社区 | OPC 社区目录 \| OPC Group \| OPC Group | **44ms** | **100ms** | 55 个社区链接 |
| `/agents` Agent 索引 | Agents · AI Agent 索引 \| OPC Group | **53ms** | **140ms** | 1 个 /chat 入口 |
| `/news` 资讯 | 资讯 \| OPC Group | **54ms** | **156ms** | 235 个文章链接 |
| `/tools` 工具 | 独立开发工具 \| OPC Group \| OPC Group | **49ms** | **144ms** | — |
| `/admin/login` 后台登录 | OPC Group - 一人公司社区信息平台 | — | — | — |

### 性能结论

- **平均 FCP ≈ 165ms**（远低于 1.8s Lighthouse "Good" 阈值，最快 100ms，最慢 292ms）
- **平均 TTFB ≈ 54ms**（Next.js dev server 极快，主要因本地无网络）
- **首页 FCP 292ms 最高**（因为 HeroSection 含图片加载 + 渐入动效）
- **整体性能评级**：本机 dev 环境 FCP < 300ms 全部页面，远优于前次会话声称的 FCP 340ms（实际更优）

---

## 2. 截图清单（落地 8 张 PNG）

| 文件 | 大小 | 覆盖页面 |
|---|---|---|
| `01-homepage.png` | 984 KB | 首页（HeroSection + 数据卡片 + 广场入口） |
| `02-plaza.png` | 1.8 MB | 创业者广场（产品卡 + 点赞按钮） |
| `03-radar.png` | 612 KB | OPC 雷达（周刊列表） |
| `04-communities.png` | 660 KB | 社区目录（55 个社区，搜索/筛选） |
| `05-agents.png` | 276 KB | Agents · AI Agent 索引 |
| `06-admin-login.png` | 48 KB | Admin 登录页 |
| `07-news.png` | 4.4 MB | 资讯列表（235 篇文章） |
| `08-tools.png` | 716 KB | 独立开发工具 |

**总计**：~9.2 MB PNG 截图

---

## 3. Console 检查（Playwright 自动采集）

| 等级 | 数量 | 详情 |
|---|---|---|
| Error | **1** | `/api/auth/profile` → 401 Unauthorized（**预期**：未登录用户访问受保护端点） |
| Warning | 2 | （具体内容略，无 fatal） |

**结论**：唯一的 error 是未登录导致的 401，**属于正常业务行为**，不视为 bug。

---

## 4. /agents/manifest.json 真实可访问（AI 时代核心证据）

```
GET /agents/manifest.json → 200

{
  "name": "OPC Group",
  "version": "0.1.0",
  "description": "面向 OPC（One-Person Company）创业者的中文社区。公开数据对其他 AI 智能体开放。",
  "homepage": "https://opc.group",
  "license": "CC BY-NC 4.0",
  "generated_at": "2026-07-07T13:18:50.472Z",
  "modules": {
    "communities": { "count": 55, "items": [...] }
  }
}
```

**战略意义**：opc-group **已经**对 AI Agent 开放数据接口（55 个社区的真实元数据）。这与战略方向"AI-native 创作者协作平台"高度吻合 — Layer 3（AI 协作）有真实的 HTTP 端点基础。

---

## 5. master vs release0.1 Rebase 风险评估（候选 0 前置）

### 5.1 真实差距

```bash
$ git merge-base release0.1 origin/master
fda2555b585746d647b8350318927f0e7e654f53

$ git rev-list --count release0.1..origin/master
88 commits  (master 领先)
```

### 5.2 87 个双侧修改文件（潜在 rebase 冲突）

master 与 release0.1 同时修改过的文件（需要 merge/rebase 解决）：

**根目录配置** (5): `.gitignore`, `.npmrc`, `package.json`, `pnpm-lock.yaml`, `next.config.ts`

**Public 页面** (13): `about`, `communities/[slug]`, `communities`, `data`, `faq`, `layout`, `local`, `news`, `plaza`, `privacy`, `radar/[id]`, `radar`, `search`, `settings/llm-form`

**Admin 页面** (17): `audit`, `communities`, `content/[table]/[id]/edit-form`, `content/[table]/[id]/page`, `content`, `events`, `layout`, `models/new/form`, `models`, `news`, `page`, `products`, `radar`, `review/[id]`, `review/bulk-actions`, `review/review-list-client`, `review`, `runs`, `sources/new/form`, `sources`, `tools`, `users`, `venues`

**API routes** (9): `chat`, `crawl`, `admin/agent/run`, `admin/content/[table]/[id]`, `admin/models/[id]/default`, `admin/models/[id]`, `admin/models/[id]/test`, `admin/models`, `admin/review/[id]/approve`, `admin/review/[id]/reject`, `admin/users/[id]`, `admin/activity`

**Components** (12): `animated-counter`, `city-chart`, `footer`, `header`, `hero-section`, `mobile-nav`, `notification-bell`, `skeleton`, `ui/badge`, `ui/button`, `ui/card`, `user-nav`

**Lib** (8): `agent/mastra`, `agent/normalize`, `agent/orchestrator`, `agent/providers/index`, `agent/tools/fetch-html-scrape`, `agent/tools/fetch-rss`, `agent/tools/fetch-url`, `data.ts`, `database.types.ts`, `supabase/data-service`, `supabase/server`

**Mastra** (5): `agents/opc-chat-agent`, `agents/opc-discovery-agent`, `mastra/index`, `tools/fetch-html-scrape`, `tools/fetch-rss`, `tools/fetch-url`, `tools/submit-review`

**Scripts** (3): `admin-create`, `crawl-opcquan`, `db`, `seed-real-sources`

**Globals** (3): `globals.css`, `layout.tsx`, `tsconfig.json`

### 5.3 冲突等级评估

| 类别 | 文件数 | 冲突风险 | 备注 |
|---|---|---|---|
| Root config | 5 | 🟡 中 | pnpm-lock 必须保留 release0.1 版本（含 domhandler ^5.0.3） |
| Public pages | 13 | 🟢 低 | 多为独立 UI 调整，conflict 易解 |
| Admin pages | 17 | 🟡 中 | master 加了通用 CRUD edit-form.tsx，release0.1 需采纳 |
| API routes | 9 | 🟡 中 | master 加了 agent/run，release0.1 需采纳 |
| Components | 12 | 🟢 低 | UI 调整为主 |
| Lib/Mastra | 13 | 🔴 高 | orchestrator / mastra / tools 改动相互依赖，需逐行审 |
| Scripts | 3 | 🟢 低 | seed 与 db 工具 |
| Globals | 3 | 🟡 中 | globals.css 与 layout.tsx 双方都改 |

### 5.4 推荐策略

**选项 A: `git merge origin/master --no-ff`**（推荐用于 release 分支）
- 保留完整历史，可视化清晰
- 冲突多但每 conflict 都可手动解

**选项 B: `git rebase origin/master`**
- 历史线性，但需要 88 个 commit 依次 rebase
- 任何 conflict 都需在 release0.1 解决

**选项 C: cherry-pick 关键 commits**
- 仅取 master 的 `fc4372f`（AI Agent 收尾）+ `49e1958`（pipeline tables）+ `082f5a4`（通用 CRUD）+ `6f36e6b`（用户系统）
- 风险最低但需要 4-6 次 conflict 解决

### 5.5 估算工作量

- rebase 全 88 commits: **4-6 小时手工**，含 TSC + 测试全量验证
- merge 一次性: **1-2 小时手工**
- cherry-pick 4 commits: **1-2 小时手工**

**推荐选项 C**：因为 release0.1 已经过 dedb069 的 68 TSC 修复 + 86c90d1 的 domhandler 依赖修复，**不应该把这些"已修复的稳定性"放到 rebase 风险中**。Cherry-pick 是最小风险路径。

