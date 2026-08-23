# OPC Group · Documentation

> 文档中枢。所有 docs 在这里索引，按角色分组。

## 按角色导航

### 我是访问者 / 用户
- [README.md](../README.md) — 项目门面、特性矩阵、快速开始
- [FAQ.md](FAQ.md) — 产品 / 技术 / 运营常见问题

### 我想贡献代码
- [CONTRIBUTING.md](../CONTRIBUTING.md) — 工作流、commit 规范、必跑检查
- [DEVELOPMENT.md](DEVELOPMENT.md) — 工具链、脚本、约定
- [GLOSSARY.md](GLOSSARY.md) — 名词解释

### 我想部署到生产
- [DEPLOYMENT.md](DEPLOYMENT.md) — Vercel + Supabase + Capacitor 全流程
- [SUPABASE.md](../SUPABASE.md) — 数据库运维
- [REMOTE_SUPABASE.md](REMOTE_SUPABASE.md) — 远程 Supabase 切换

### 我要集成 API
- [API.md](API.md) — REST 完整参考（公开 + Admin + v1）
- [docs/superpowers/specs/](../openspec/specs/) — 内部规范

### 我想理解架构
- [ARCHITECTURE.md](ARCHITECTURE.md) — 4 层架构 + 数据流
- [OPC_GROUP_V4_GRAND_ARCHITECTURE.md](OPC_GROUP_V4_GRAND_ARCHITECTURE.md) — 大架构 v4
- [MASTRA_TOPLEVEL_DESIGN.md](../MASTRA_TOPLEVEL_DESIGN.md) — AI 层设计
- [AGENT_MASTRA_CURRENT_STATE.md](AGENT_MASTRA_CURRENT_STATE.md) — Agent 当前状态

### 我要查历史 / 审计
- [AUDIT-2026-06-23-data-pipeline.md](AUDIT-2026-06-23-data-pipeline.md) — 数据管道审计
- [E2E-ADMIN-SWITCH-MODEL.md](E2E-ADMIN-SWITCH-MODEL.md) — 后台模型切换 E2E
- [analysis/](analysis/) — 战略分析、release 计划、build 流水线
- [verify-2026-07-07/](verify-2026-07-07/) — 验证截图与报告

### 我想了解 Agent 工作流
- [../openspec/changes/](../openspec/changes/) — 变更提案
- [../openspec/specs/](../openspec/specs/) — 已审定的能力规范

## 排错优先级

1. 启动报错 → [TROUBLESHOOTING.md §1](TROUBLESHOOTING.md)
2. 数据库报错 → [TROUBLESHOOTING.md §2](TROUBLESHOOTING.md)
3. AI 报错 → [TROUBLESHOOTING.md §3](TROUBLESHOOTING.md)
4. 移动端报错 → [TROUBLESHOOTING.md §4](TROUBLESHOOTING.md)
5. 部署报错 → [TROUBLESHOOTING.md §5](TROUBLESHOOTING.md) + [DEPLOYMENT.md](DEPLOYMENT.md)

## 文档贡献

文档与代码同等重要。改动 docs/ 下任何文件前请：

1. 看 [CONTRIBUTING.md §7 提交规范](../CONTRIBUTING.md)
2. commit 前跑 `markdownlint docs/`（如果配置了）或人工检查链接
3. PR 描述里写明修改的章节与原因
