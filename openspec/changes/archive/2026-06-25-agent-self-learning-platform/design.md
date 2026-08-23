## Context

OPC Group 当前运行在 Next.js 16 + Supabase + Mastra `@mastra/core ^1.42.0`，但 Mastra 能力利用率仅 ~30%（2 个扁平 Agent + 4 个固定 Tool，无 Memory/RAG/Workflow/Evals/MCP）。Admin 后台有 5 个路由 404、radar schema 漂移等 bug。分析报告 `ADMIN_ANALYSIS_2026-06-24.md` 和 `MASTRA_TOPLEVEL_DESIGN.md` 已详述。

## Goals / Non-Goals

**Goals:**
- 修复 admin 后台 P0 路由 + radar + kind + 模型重复等 bugs
- Mastra 升级：Memory、RAG、Workflow、Evals、MCP
- 三层 Agent（L1 Discovery 自学习 + L2 Curator 策展 + L3 Chat 记忆化）
- 新增 `/admin/agent` 可视化页面

**Non-Goals:**
- 不改公开页面布局
- 不改 Supabase/ Vercel 部署架构
- 不下载二进制文件（图片只存 URL + SHA-256）

## Decisions

### 1. 三层 Agent 架构

```
L1 Discovery Agent (升级)       L2 Curator Agent (新)       L3 Chat Agent (升级)
├─ 6 tools + selector 自学习    ├─ score/dedupe/classify    ├─ Memory + RAG
├─ 多模态 (og:image/links)      └─ 输出结构化决策 JSON      └─ vectorQuery tool
└─ 写入 agent_memory                                       └─ working memory
```

**Why**: 当前 2 个 Agent 职责混合，发现 + 策展逻辑耦合在 orchestrator.ts 的 if-else 中。分层后每层独立测试、独立升级。

### 2. pgvector 作为向量存储（非 Pinecone/Weaviate）

**Why**: Supabase 原生支持 pgvector，零额外运维。`@mastra/pg` + `@mastra/rag` 直接复用现有 `DATABASE_URL`。

### 3. Workflow 替代手写 orchestrator

**Why**: Mastra Workflow 支持 suspend/resume（人审后恢复）、并行 step、内置可观测。当前 `orchestrator.ts` 是同步 for 循环，出异常时没有重试/暂停机制。

### 4. 图片仅存 metadata（URL + SHA-256）

**Why**: 存储二进制图片成本高。先存 metadata，后续 OCR/embed 作为独立 async job。

### 5. Selector 自学习策略

当 selector 返回 0 items → mini-LLM 调用猜新 selector → 失败 ≥3 次标记 source unhealthy → 持续 N 天自动 disable。

**Why**: 最小侵入，不破坏现有 fetch 工具接口。

### 6. 模型去重：upsert 而非 delete

resolver.ts 在 insert 前 `SELECT WHERE provider=? AND name=? LIMIT 1`，找到则 update。

**Why**: 保留历史 UUID 避免外键断裂。

## Risks / Trade-offs

- [pgvector 需要 Supabase 付费] → 先用本地 Docker Supabase 的 pgvector 开发，生产前确认
- [RSSHub 超时不是代码问题] → health-check-workflow 自动检测并 disable
- [73% partial 率短期不会清零] → 自学习 + health-check 逐步改善，目标 < 30%
- [设计文档很长] → 复用 MASTRA_TOPLEVEL_DESIGN.md 详细方案，本文件只做高层决策

## Migration Plan

1. Phase 1 (地基): pgvector 迁移 + 依赖安装 + Memory/RAG 接入 → 聊天先变"懂内容"
2. Phase 2 (自学习): Discovery 升级 + Curator Agent + 多模态工具
3. Phase 3 (Workflow): 5 个 workflow + Evals + `/admin/agent` 页
4. Phase 4 (MCP): MCP server + client 对外开放

每 Phase 可独立合并部署，不中断线上服务。

## Open Questions

- pgvector 生产计划费用？（本地 Docker 开发不需要）
- RSSHub 是否换用其他公共实例或自建？
