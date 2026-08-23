# OPC Group · 基于 Mastra 的顶级 AI Agent 设计方案

> 适用范围：`opc-group/` Next.js + Supabase 项目
> 关联报告：`opc-group/ADMIN_ANALYSIS_2026-06-24.md`（已写 467 行的后台全量体检）
> 目标：以"最佳最小方式"把当前 5/10 级别的 Mastra agent，升级到能自学习、自适应、多模态采集、并且把内容沉淀成可被聊天/公开页/外部 MCP 客户端复用的知识库。
> 输出语言：中文。代码片段直接对照 `src/mastra/` 下的真实文件路径。

---

## 0. 一句话结论

opc-group 已经跑在 `@mastra/core ^1.42.0` 上，但只用了 Mastra 大约 30% 的能力：只有 Agent + Tool，**没有 Memory、没有 RAG、没有 Workflow、没有 Evals、没有 MCP**。本方案把这 5 块按"地基 → 工具 → 编排 → 度量 → 对外"四个阶段补齐，最终形成一套可以自学习、自适应、并把 OPC 全站数据作为知识资产对外暴露的 Agent 体系。

---

## 1. 现状 vs 顶级方案对比

| 能力维度 | 当前实现 | 顶级方案 | 差距打分 |
| --- | --- | --- | --- |
| Agent 数量与分层 | 2 个扁平 Agent（discovery / chat） | 三层（L1 采集 · L2 策展 · L3 对话） | 4 → 9 |
| 模型解析 | DB → env 兜底，admin 改完即时生效（`src/mastra/index.ts:58-66`） | 保留 + 给每层 Agent 单独配模型/温度 | 8 → 9 |
| 记忆 | **无**，每次对话从零开始 | working memory（用户画像）+ semantic recall（向量库）+ 最近 N 条对话 | 0 → 9 |
| 检索 | 公开页 `ILIKE` SQL 搜索 | PgVector + `createVectorQueryTool` 语义检索全站 200+ 内容 | 2 → 9 |
| 采集 | 4 个固定工具（rss / url / html / submit）；选择器写死 | 工具自学习失败选择器、抓取链接 + og:image 多模态、AI 摘要 | 4 → 9 |
| 编排 | `src/lib/agent/orchestrator.ts` 手写 if-else | Mastra `createWorkflow().then().commit()` + `suspend/resume` 人审 | 3 → 9 |
| 度量 | 仅 `runs` 表记录 partial/success | LLMRubric 评估抓取质量 + 聊天相关性，结果回写 `runs.scores` | 1 → 8 |
| 对外接口 | `/api/chat`、`/api/admin/agent/run` | + MCP server（暴露 OPC 数据）+ MCP client（接入外部工具） | 0 → 8 |
| 可观测 | 仅 console.log | Mastra traces / threads / scores（dev CLI + 生产 logger） | 2 → 8 |

> 当前综合分：5/10。Phase 1-4 全部落地后预计 9/10，符合"顶级"标准。

---

## 2. 三层 Agent 架构

```
                ┌────────────────────────────────────────────────────────┐
                │                  L3  OPC Chat Agent                     │
                │   • working memory：用户画像（城市/行业/偏好）           │
                │   • semantic recall：向量检索全站内容                    │
                │   • 工具：vectorQuery + fetchUrl + submitForReview      │
                └─────────────────────────▲──────────────────────────────┘
                                          │ 调用 / 引用
                                          │
                ┌─────────────────────────┴──────────────────────────────┐
                │                  L2  OPC Curator Agent（新）            │
                │   • 给候选打质量分（0-10）、自动分类、去重、打标签       │
                │   • 工具：scoreContent + dedupe + classify + submit    │
                └─────────────────────────▲──────────────────────────────┘
                                          │ 喂入候选
                                          │
                ┌─────────────────────────┴──────────────────────────────┐
                │                  L1  OPC Discovery Agent（升级）        │
                │   • 现有 4 工具 + selector 自学习 + 链接/图片抽取        │
                │   • 失败自动换 selector，成功的选择器写回 sources 表     │
                └────────────────────────────────────────────────────────┘
```

注册位置：`src/mastra/index.ts`，把 `agents: {}` 扩成三个，并复用现有 `withDynamicModel` 拦截器，三个 Agent 都能继续在 `/admin/models` 里热切换底层模型。


---

## 3. 地基：Memory + Storage + Vector

### 3.1 依赖补全

```bash
pnpm add @mastra/memory @mastra/libsql @mastra/pg @mastra/rag
```

- `@mastra/memory`：`Memory` 类、`semanticRecall`、`workingMemory`
- `@mastra/libsql`：本地 dev 用 SQLite 存 `threads` / `messages`
- `@mastra/pg`：生产环境复用 Supabase Postgres + pgvector
- `@mastra/rag`：`PgVector`、`createVectorQueryTool`、`createGraphRAGTool`

### 3.2 在 Supabase 启用 pgvector

新建迁移 `supabase/migrations/20260625000001_enable_pgvector.sql`：

```sql
create extension if not exists vector;

create table if not exists agent_memory_threads (
  id uuid primary key default gen_random_uuid(),
  resource_id text not null,           -- 用户 id 或匿名 session id
  title text,
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists agent_memory_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid references agent_memory_threads(id) on delete cascade,
  role text not null,
  content jsonb not null,
  created_at timestamptz default now()
);
create index on agent_memory_messages(thread_id, created_at);

-- RAG 索引
create table if not exists opc_content_embeddings (
  id uuid primary key default gen_random_uuid(),
  source_table text not null,          -- communities / products / news / tools / venues
  source_id uuid not null,
  chunk text not null,
  embedding vector(1536),              -- text-embedding-3-small
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz default now(),
  unique (source_table, source_id, chunk)
);
create index on opc_content_embeddings using ivfflat (embedding vector_cosine_ops);
```

### 3.3 `src/mastra/memory.ts`（新）

```ts
import { Memory } from "@mastra/memory";
import { PostgresStore } from "@mastra/pg";
import { PgVector } from "@mastra/rag";
import { openai } from "@ai-sdk/openai";

const connectionString = process.env.DATABASE_URL!;       // Supabase pooled URL
const directUrl = process.env.DIRECT_URL ?? connectionString;

export const storage = new PostgresStore({ connectionString });
export const vector  = new PgVector({ connectionString: directUrl });

export const opcMemory = new Memory({
  storage,
  vector,
  embedder: openai.embedding("text-embedding-3-small"),
  options: {
    lastMessages: 10,                       // 最近 10 条对话
    semanticRecall: {
      topK: 5,                              // 每次召回 5 条相关历史/全站内容
      messageRange: { before: 2, after: 1 },
    },
    workingMemory: {
      enabled: true,
      template: `# 用户画像
- 所在城市：
- 行业 / 角色：
- 关注主题（OPC 社区 / 工具 / 场地 / 产品 / 活动）：
- 最近一次提问：
`,
    },
  },
});
```

### 3.4 `src/mastra/index.ts` 改造（最小 diff）

```ts
import { Mastra } from "@mastra/core";
import { storage, opcMemory } from "./memory";
import { opcDiscoveryAgent } from "./agents/opc-discovery-agent";
import { opcCuratorAgent }   from "./agents/opc-curator-agent";   // 新增
import { opcChatAgent }      from "./agents/opc-chat-agent";
import { discoverWorkflow }  from "./workflows/discover-workflow"; // 新增

export const mastra = new Mastra({
  storage,                                     // 让 Mastra 统一管 threads / messages
  agents: { opcDiscoveryAgent, opcCuratorAgent, opcChatAgent },
  workflows: { discoverWorkflow },
});
```

`withDynamicModel` 拦截器保留不动，三个 Agent 仍然走 admin 模型热切换。

### 3.5 在 Agent 上挂 Memory（chat agent 为例）

```ts
// src/mastra/agents/opc-chat-agent.ts —— 仅增加 memory 字段
import { opcMemory } from "../memory";

export const opcChatAgent = new Agent({
  id: "opc-chat-agent",
  // ...保留原 name / description / instructions / model / tools
  memory: opcMemory,
});
```

调用侧（`/api/chat/route.ts`）传入 `resourceId` + `threadId`：

```ts
const agent = await getAgent("opc-chat-agent");
const result = await agent.stream(messages, {
  memory: {
    resource: userId ?? `anon-${cookieId}`,
    thread: threadId,                          // 没有就让 Mastra 自动建
  },
});
```

效果：
1. 同一用户跨会话能记住"我在杭州，做独立咨询"，不用反复问。
2. semantic recall 自动把"两周前你提到的 wework 上海徐汇店"召回来。
3. workingMemory 模板让 LLM 主动维护用户画像 JSON，admin 可直接查看。


---

## 4. RAG 知识库：把全站 200+ 内容变成 Agent 的"长期记忆"

### 4.1 数据范围

| 源表 | 用途 | chunk 策略 |
| --- | --- | --- |
| `communities` | OPC 社区 / 联合办公 | name + city + tags + intro 拼成单 chunk |
| `products` | 独立产品 / SaaS | name + tagline + features + pricing 一段一 chunk |
| `news` | 行业资讯 | title + summary + excerpt 一段一 chunk |
| `tools` | 工具卡 | name + category + description |
| `venues` | 场地 | name + city + address + facilities |
| `events` | 活动 | name + city + date + description |
| `extracted_items`（已审核） | Agent 自采内容 | title + summary + excerpt |

### 4.2 索引脚本 `scripts/embed-content.ts`（新）

```ts
import { MDocument } from "@mastra/rag";
import { openai } from "@ai-sdk/openai";
import { embedMany } from "ai";
import { vector } from "@/mastra/memory";
import { supabaseAdmin } from "@/lib/supabase/admin";

const TABLES = ["communities", "products", "news", "tools", "venues", "events"] as const;

for (const table of TABLES) {
  const { data } = await supabaseAdmin.from(table).select("*");
  for (const row of data ?? []) {
    const text = renderChunk(table, row);                 // 模板拼接
    const doc = MDocument.fromText(text, {
      table, source_id: row.id, name: row.name ?? row.title,
    });
    const chunks = await doc.chunk({ size: 512, overlap: 64 });
    const { embeddings } = await embedMany({
      model: openai.embedding("text-embedding-3-small"),
      values: chunks.map((c) => c.text),
    });
    await vector.upsert({
      indexName: "opc_content",
      vectors: embeddings,
      metadata: chunks.map((c) => ({ ...c.metadata })),
    });
  }
}
```

跑法：`pnpm tsx scripts/embed-content.ts`，或挂到下文的 `weekly-radar-workflow` 里每日增量。

### 4.3 给 Chat Agent 加 vectorQuery 工具

```ts
// src/mastra/tools/vector-query.ts（新）
import { createVectorQueryTool } from "@mastra/rag";
import { openai } from "@ai-sdk/openai";

export const opcVectorQueryTool = createVectorQueryTool({
  id: "opc_vector_query",
  description: "在 OPC Group 全站内容向量库中检索相关条目。输入用户问题，返回 top-k 命中的 communities / products / venues / news。",
  vectorStoreName: "pgVector",
  indexName: "opc_content",
  model: openai.embedding("text-embedding-3-small"),
});
```

挂到 `opc-chat-agent`：

```ts
tools: { fetchUrlTool, fetchHtmlScrapeTool, submitForReviewTool, opcVectorQueryTool },
```

验收场景：用户输入"杭州有什么 AI 联合办公空间？" → Agent 调 `opc_vector_query` → 返回真实 `communities` + `venues` 行 → 用 LLM 组织一段含真实链接的回答（不再幻觉）。

---

## 5. L1 Discovery Agent 升级：自学习 + 多模态

### 5.1 选择器自学习 `src/mastra/tools/fetch-html-scrape.ts`（改）

当前实现：CSS selector 写死在 sources 表里，失败就 partial。升级思路：

1. 抓取失败时，把页面 HTML 投给一个 **mini-LLM 调用**（同 admin 模型），要求"猜出能选到标题/列表的 selector"。
2. 把猜到的 selector 临时执行一次；若命中 ≥ 1 条，写回 `sources.selectors_learned` JSONB 字段。
3. 下一次跑同源时优先用 learned selector，再不行才回到人工配置 + 再次自学习。

```ts
// 伪代码片段（新增到 fetch-html-scrape.ts）
if (items.length === 0) {
  const llmSelectors = await suggestSelectorsFromHtml({
    html: rawHtml,
    hint: source.kind,        // 如 news / community
    model: await resolveMastraModel(),
  });
  items = applySelectors(rawHtml, llmSelectors);
  if (items.length > 0) {
    await supabaseAdmin
      .from("sources")
      .update({ selectors_learned: llmSelectors, learned_at: new Date().toISOString() })
      .eq("id", source.id);
  }
}
```

### 5.2 多模态抓取 `src/mastra/tools/fetch-url.ts`（改）

当前只取 `og:title` + 摘要。升级：

| 字段 | 取法 |
| --- | --- |
| `image` | 已有 `og:image` → 增加：`<article> img[src]` 第一张 + 转 `https://` |
| `links` | `<a href>` 同域 + 站外白名单（github.com / xiaohongshu.com / weibo.com），过滤 ≤ 20 条 |
| `gallery` | 检测 `<picture>` / `<figure>` 列表，最多 5 张 |
| `embeds` | 识别 youtube / bilibili / 视频号 iframe，存 `embed_url` |

返回 schema 升级（zod）：

```ts
export const FetchUrlOutput = z.object({
  title: z.string().max(200),
  excerpt: z.string().max(500),
  image: z.string().url().optional(),
  gallery: z.array(z.string().url()).max(5).default([]),
  links: z.array(z.object({ href: z.string().url(), text: z.string().max(120) })).max(20).default([]),
  embeds: z.array(z.object({ kind: z.enum(["youtube", "bilibili", "video"]), url: z.string().url() })).default([]),
  published_at: z.string().datetime().optional(),
});
```

落库：`extracted_items` 加 `gallery jsonb`, `links jsonb`, `embeds jsonb`。

### 5.3 新工具 `enrich-content`（新）

抓回 RawItem 后，并行做三件事：

```ts
// src/mastra/tools/enrich-content.ts
export const enrichContentTool = createTool({
  id: "enrich_content",
  description: "对一条 RawItem 做并行增强：AI 摘要、图片识别、关联链接抽取。",
  inputSchema: z.object({ item_id: z.string().uuid() }),
  execute: async ({ context }) => {
    const item = await loadItem(context.item_id);
    const [summary, imageMeta, related] = await Promise.all([
      llmSummarize(item.excerpt),                                // 200 字以内
      probeImage(item.image),                                    // size / alt / 是否真存在
      findRelatedFromVectorIndex(item.title),                    // 用 4.3 的向量库找 top-3
    ]);
    return { summary, imageMeta, related };
  },
});
```

挂回 `opcDiscoveryAgent.tools`，让 Agent 自己决定何时调用（典型路径：抓 URL → 入 extracted_items → enrich → 进 review_queue）。


---

## 6. L2 Curator Agent（新）：让候选内容自己排队

定位：在 L1 抓到候选后、人工审核之前，先让一个"策展 Agent"做内容质量评分、去重、自动分类、打标签，把 review_queue 从"杂货堆"变成"按分排好的看板"。

`src/mastra/agents/opc-curator-agent.ts`：

```ts
import { Agent } from "@mastra/core/agent";
import { resolveMastraModelFromEnv } from "../model-resolver-db";
import { opcMemory } from "../memory";
import { scoreContentTool } from "../tools/score-content";
import { dedupeContentTool } from "../tools/dedupe-content";
import { classifyContentTool } from "../tools/classify-content";

export const opcCuratorAgent = new Agent({
  id: "opc-curator-agent",
  name: "OPC Curator Agent",
  description: "对采集到的候选内容做质量评分、去重、自动分类与标签，输出可被 review_queue 直接消费的结构化结果。",
  instructions: `你是 OPC Group 的内容策展助手。
对每条候选内容，请：
1. 调 score_content 给出 0-10 的整体分（标题清晰度 / 信息密度 / 与 OPC 主题相关性）。
2. 调 dedupe_content 检查是否与 opc_content 索引中已有内容重复（相似度 ≥ 0.92 视为重复）。
3. 调 classify_content 判断 kind（community / product / news / tool / venue / event）并给 ≤5 个 tags。
4. 输出 JSON：{ score, duplicate_of, kind, tags, recommend_action: "publish" | "review" | "drop" }。
score ≥ 8 且 duplicate_of 为空 → recommend_action = "publish"；
3 ≤ score < 8 → "review"；其他 → "drop"。`,
  model: resolveMastraModelFromEnv(),
  memory: opcMemory,
  tools: { scoreContentTool, dedupeContentTool, classifyContentTool },
});
```

三个新工具骨架（每个 30~60 行，省略实现，注释清晰即可）：

| 工具 id | 关键依赖 | 行为 |
| --- | --- | --- |
| `score_content` | Mastra `LLMRubric` | 用 rubric 给 0-10 分，返回 reasons |
| `dedupe_content` | `vector.query({ indexName: "opc_content" })` | 取 topK=3，最高相似度即 duplicate_of |
| `classify_content` | 直接调当前 active model | zod enum 输出 + tags |

---

## 7. Workflow 编排：把"手写 orchestrator"换成 Mastra Workflow

现有 `src/lib/agent/orchestrator.ts` 是同步 if-else。Mastra Workflow 能给出**可暂停、可恢复、可并行、可被 admin 看图**的有向图。

### 7.1 `discover-workflow`（核心）

```ts
// src/mastra/workflows/discover-workflow.ts
import { createWorkflow, createStep } from "@mastra/core/workflows";
import { z } from "zod";
import { getAgent } from "../index";

const discoverStep = createStep({
  id: "discover",
  inputSchema: z.object({ source_id: z.string().uuid() }),
  outputSchema: z.object({ item_ids: z.array(z.string().uuid()) }),
  execute: async ({ inputData }) => {
    const agent = await getAgent("opc-discovery-agent");
    const result = await agent.generate(
      `请用 fetch_rss / fetch_html_scrape 抓取 source ${inputData.source_id} 的最新内容并入 extracted_items。`,
    );
    return { item_ids: parseItemIds(result.text) };
  },
});

const curateStep = createStep({
  id: "curate",
  inputSchema: z.object({ item_ids: z.array(z.string().uuid()) }),
  outputSchema: z.object({ to_publish: z.array(z.string().uuid()), to_review: z.array(z.string().uuid()) }),
  execute: async ({ inputData }) => {
    const agent = await getAgent("opc-curator-agent");
    // 并行打分
    const decisions = await Promise.all(
      inputData.item_ids.map((id) => agent.generate(`item_id=${id}，请返回 JSON 决策。`)),
    );
    return groupDecisions(decisions);
  },
});

const humanReviewStep = createStep({
  id: "human-review",
  inputSchema: z.object({ to_review: z.array(z.string().uuid()) }),
  resumeSchema: z.object({ approved: z.array(z.string().uuid()) }),   // 等 admin 在 /admin/review 操作
  outputSchema: z.object({ approved: z.array(z.string().uuid()) }),
  execute: async ({ inputData, suspend, resumeData }) => {
    if (!resumeData) {
      await suspend({ to_review: inputData.to_review });               // 挂起，等 admin
      return { approved: [] };
    }
    return { approved: resumeData.approved };
  },
});

const publishStep = createStep({
  id: "publish",
  inputSchema: z.object({ approved: z.array(z.string().uuid()) }),
  outputSchema: z.object({ published: z.number() }),
  execute: async ({ inputData }) => publishToPublicTables(inputData.approved),
});

export const discoverWorkflow = createWorkflow({
  id: "discover-workflow",
  inputSchema: z.object({ source_id: z.string().uuid() }),
  outputSchema: z.object({ published: z.number() }),
})
  .then(discoverStep)
  .then(curateStep)
  .then(humanReviewStep)
  .then(publishStep)
  .commit();
```

admin 端 `/admin/review` 点击"通过"时，调用：

```ts
await mastra.getWorkflow("discover-workflow").resume({
  runId,
  stepId: "human-review",
  resumeData: { approved: [...] },
});
```

### 7.2 其余 4 个 Workflow（骨架级清单）

| Workflow | 触发 | 步骤 | 价值 |
| --- | --- | --- | --- |
| `enrich-workflow` | discover 后 fan-out | parallel(fetchUrl + ogImage + linkExtract) → enrich → submit | 把单条内容补成多模态卡片 |
| `weekly-radar-workflow` | cron 每周一 09:00 | aggregate sources → 调 chat agent 写周报 → 入 `news` → 推送邮件 | 让 OPC 自动产出"周雷达"内容 |
| `health-check-workflow` | cron 每日 03:00 | 跑所有 sources → 统计 partial/failed → 连续 3 天失败自动 `disabled=true` 并发 alert | 解决报告里发现的 73% partial 问题 |
| `user-onboarding-workflow` | 新用户首次进 `/chat` | greet → 5 个画像问题 → 写入 workingMemory | 后续对话变成真正"懂用户"的助手 |

### 7.3 Admin 可视化

Mastra 自带 dev CLI（`pnpm mastra dev`）就能在 `http://localhost:4111` 看到 workflow 图、threads、scores。生产环境我们在 `/admin/agents` 页面加三个新 tab：

- **Workflows**：列出每个 workflow 最近 20 次 run，点击进入 step-by-step 时间线（直接读 `mastra_workflows_runs` 表）
- **Threads**：列出所有 chat 会话 + 用户画像 JSON
- **Scores**：每条 publish 内容对应的 LLMRubric 评分曲线


---

## 8. Evals：把"看起来还行"换成可量化的分数

### 8.1 抓取质量 eval

```ts
// src/mastra/evals/discovery-quality.ts
import { LLMRubric } from "@mastra/evals";
import { resolveMastraModel } from "../model-resolver-db";

export const discoveryQuality = new LLMRubric({
  id: "discovery-quality",
  model: await resolveMastraModel(),
  rubric: [
    { id: "title_clarity",   weight: 0.3, prompt: "标题是否清晰反映正文主题？" },
    { id: "info_density",    weight: 0.3, prompt: "excerpt 是否包含足够信息让用户决定是否点入？" },
    { id: "source_accuracy", weight: 0.2, prompt: "字段是否对应真实页面（无幻觉）？" },
    { id: "image_quality",   weight: 0.2, prompt: "image 字段是否真实可访问？" },
  ],
});
```

挂在 `discover-workflow.curate` 步骤之后，把分数写入 `runs.scores` JSONB，admin 可在 `/admin/runs` 直接看曲线。

### 8.2 聊天相关性 eval

```ts
export const chatRelevance = new LLMRubric({
  id: "chat-relevance",
  rubric: [
    { id: "answers_query",  weight: 0.5, prompt: "回答是否真的回到了用户的问题？" },
    { id: "cites_sources",  weight: 0.3, prompt: "是否引用了 opc.group 内的真实链接？" },
    { id: "no_hallucination", weight: 0.2, prompt: "是否避免了编造不存在的社区/产品？" },
  ],
});
```

每条 chat 完成时异步触发，结果写入 `agent_memory_threads.metadata.eval`。低于 6 分的会话自动出现在 admin 的"待优化对话"看板。

---

## 9. MCP：把 OPC Group 自己也变成 Agent 生态的一份子

Mastra `^1.42` 原生支持 MCP（Model Context Protocol）。我们做两件事：

### 9.1 暴露为 MCP server `src/mastra/mcp-server.ts`

```ts
import { MCPServer } from "@mastra/core/mcp";
import { mastra } from "./index";

export const opcMcpServer = new MCPServer({
  name: "opc-group",
  version: "0.1.0",
  tools: {
    search_opc_content: async ({ query, topK = 5 }) => {
      const r = await mastra.getVector("pgVector")?.query({
        indexName: "opc_content", queryVector: await embed(query), topK,
      });
      return r;
    },
    submit_opc_candidate: async (payload) => callSubmitReview(payload),
  },
});
```

部署：`/app/api/mcp/route.ts` 暴露 SSE 入口，外部 Cursor / Claude Desktop / 第三方 Agent 平台可直接接入。

### 9.2 作为 MCP client 接入外部工具

```ts
// src/mastra/mcp-clients.ts
import { MCPClient } from "@mastra/core/mcp";

export const githubMcp = new MCPClient({
  url: process.env.GITHUB_MCP_URL!,           // 比如官方 github MCP
  toolsAllowList: ["search_repositories", "list_issues"],
});

export const webSearchMcp = new MCPClient({
  url: process.env.WEB_SEARCH_MCP_URL!,
});
```

把它们的 tools 注入到 `opcDiscoveryAgent`，让 Agent 在抓 RSS 之前可以先做一次 web 搜索找到新源；在抓项目类内容时可以直接读 GitHub README。

---

## 10. 完整迁移路径

| Phase | 时长 | 交付 | 关键验收点 |
| --- | --- | --- | --- |
| **P1 · 地基** | 1 天 | pgvector 迁移 + `@mastra/memory` `@mastra/pg` `@mastra/rag` 接入 + `opc_content` 全量 embed | `/api/chat` 同会话能记住用户城市；`select count(*) from opc_content_embeddings` ≥ 200 |
| **P2 · 自学习采集** | 2 天 | fetch-html-scrape 选择器自学习 + fetch-url 多模态 + enrich-content 工具 + Curator Agent | 一条 partial 源在 24h 内自动恢复；review_queue 出现 score / kind / tags 列 |
| **P3 · Workflow + Evals** | 3 天 | 5 个 workflow 全部落地 + LLMRubric 评分 + `/admin/agents` 新增 3 个 tab | admin 在 /admin/review 点通过即触发 workflow resume；`runs.scores` 出现真实分数 |
| **P4 · MCP + 观测** | 2 天 | MCP server 暴露 / MCP client 接入 GitHub & web search / Mastra logger | 用 Cursor 接入 `opc-group` MCP 能搜出真实社区；外部 web search MCP 调用次数可在 admin 看到 |

合计 8 个工作日。每个 Phase 都可以独立合并、独立上线，不会让线上 chat / sync 中断。

---

## 11. 验收场景（用例驱动）

1. **语义检索**：用户在 `/chat` 输入"找北京的 AI 联合办公空间，最好有独立工位"。
   - Agent 调 `opc_vector_query` → 返回 3 条真实 `venues` + 2 条 `communities`。
   - 回答中每条都带 `https://opc.group/...` 真实链接，且 evaluator 给出 ≥ 8 分。

2. **跨会话记忆**：同一用户第二天回来直接问"上次提到的那家上海徐汇的怎么样？"
   - working memory 召回画像 + semantic recall 拉出昨天的对话片段。
   - Agent 不再问"您在哪里？"。

3. **自学习采集**：某个 community 站今天改了 DOM，原 selector 失败。
   - Discovery Agent 触发 selector 自学习 → 写回 `sources.selectors_learned` → 同 run 内补抓成功。
   - `runs.status` 仍为 `success`，partial 比例从 73% 降到 < 20%。

4. **多模态展示**：抓到一条小红书风格图集。
   - `fetch-url` 输出 `gallery` 数组 + `embeds`。
   - 公开页卡片渲染成"主图 + 4 张缩略 + 一段 excerpt"。

5. **审核可控**：admin 在 `/admin/review` 点击"通过"。
   - 触发 `discover-workflow.resume`，2 秒内 `published` 数据出现在公开页（顺序倒排已修复，新内容置顶）。

6. **MCP 反向价值**：Cursor 用户在自己的 IDE 里通过 MCP 调 `search_opc_content`。
   - 直接拿到 OPC Group 全站语义搜索结果，等同于把 opc.group 变成生态级数据源。


---

## 12. 文件改动清单（一眼看全）

```
opc-group/
├── package.json                                    [改] 新增 @mastra/memory @mastra/libsql @mastra/pg @mastra/rag
├── supabase/migrations/
│   └── 20260625000001_enable_pgvector.sql          [新] pgvector + agent_memory_* + opc_content_embeddings
├── scripts/
│   └── embed-content.ts                            [新] 全量 embed 入向量库
├── src/mastra/
│   ├── index.ts                                    [改] 注册 storage / curator / workflow
│   ├── memory.ts                                   [新] Memory + storage + vector 单例
│   ├── mcp-server.ts                               [新] MCPServer 暴露 OPC 数据
│   ├── mcp-clients.ts                              [新] githubMcp / webSearchMcp
│   ├── agents/
│   │   ├── opc-discovery-agent.ts                  [改] 注入 memory + 新工具
│   │   ├── opc-curator-agent.ts                    [新] L2 策展 Agent
│   │   └── opc-chat-agent.ts                       [改] 注入 memory + opcVectorQueryTool
│   ├── tools/
│   │   ├── fetch-html-scrape.ts                    [改] selector 自学习
│   │   ├── fetch-url.ts                            [改] image/gallery/links/embeds 多模态
│   │   ├── enrich-content.ts                       [新] 并行增强
│   │   ├── vector-query.ts                         [新] createVectorQueryTool
│   │   ├── score-content.ts                        [新] LLMRubric 打分
│   │   ├── dedupe-content.ts                       [新] 向量去重
│   │   └── classify-content.ts                     [新] kind + tags
│   ├── workflows/
│   │   ├── discover-workflow.ts                    [新] discover→curate→人审→publish
│   │   ├── enrich-workflow.ts                      [新]
│   │   ├── weekly-radar-workflow.ts                [新]
│   │   ├── health-check-workflow.ts                [新]
│   │   └── user-onboarding-workflow.ts             [新]
│   └── evals/
│       ├── discovery-quality.ts                    [新]
│       └── chat-relevance.ts                       [新]
└── src/app/
    ├── api/mcp/route.ts                            [新] MCP SSE 入口
    └── admin/agents/page.tsx                       [改] +Workflows / Threads / Scores 三 tab
```

合计：**新文件 16 个 / 改文件 7 个 / 迁移 1 个**。

---

## 13. 与现有报告的关系

- 本设计 **直接承接** `opc-group/ADMIN_ANALYSIS_2026-06-24.md`（467 行），其中：
  - "PGRST204 schema 漂移" → 在 P1 迁移里一起修。
  - "73% partial runs" → P2 selector 自学习 + P3 health-check-workflow 双管齐下。
  - "6 个 DeepSeek-chat 重复模型" → 不在本方案范围，建议单独 OpenSpec change。
  - "公开页排序倒排" → 不依赖 Mastra，按报告里 5 行 SQL 改即可，与本方案并行。

- Admin 账号已实测可用（`admin@opcgroup.com / [REDACTED_SECRET]`，登录验证通过；密码值不在本文件落盘）。

---

## 14. 三种执行路径，请选一个

| 选项 | 含义 | 适用场景 |
| --- | --- | --- |
| **A. 全量推进** | 顺序执行 P1 → P2 → P3 → P4，约 8 个工作日，到顶级 9/10。 | 目标就是把 opc-group 打造成 AI Agent 标杆。 |
| **B. RAG 优先** | 只做 P1 + P2 的一半（memory + vector + chat agent 升级），约 3 天，让公开页和聊天先变"懂内容"。 | 想最快看到用户侧体验提升，采集体系暂缓。 |
| **C. 拆 OpenSpec change** | 按本方案的 4 个 Phase 拆 4 个 OpenSpec change，逐个评审/落地。 | 团队/独立开发者协作，需要细粒度评审与回滚边界。 |

> 默认推荐：**C（拆 OpenSpec change）**。理由：opc-group 已经在用 OpenSpec 流程，4 个 Phase 边界清晰，每个 change 都能独立合并/独立回滚，最匹配"最佳最小方式改造"。

