# OPC Group · FAQ

> 用户和贡献者常问的问题。

## 产品

### Q1: 什么是 OPC？
**A**: One Person Company，一人公司。一个人 + 互联网工具就能运转的公司形态。OPC Group 服务于国内的 OPC 实践者社区。

### Q2: 这个项目和 Hacker News / 36 氪 / 少数派有什么不同？
**A**: HN 是英文圈、36 氪偏大厂、少数派偏工具测评。OPC Group 聚焦**一人公司 + 中文社区**，并配套 AI Agent 自动维护内容。

### Q3: 内容是 AI 生成的还是人工编辑的？
**A**: 双轨。Discovery Agent 从公开源抓取，Curator Agent 评分 + 分类 + 入审，最终由人或自动审核入主库。每条入库的内容都带来源 URL 与入库时间。

### Q4: 我可以提交自己的产品 / 社区吗？
**A**: 可以。访问 `/signup` 或 `/register` 提交，经审核后展示在 `/plaza` 与 `/communities`。

### Q5: 数据是公开的吗？
**A**: 浏览侧（communities / products / news / radar）公开；用户行为（点赞 / 浏览 / 搜索）用匿名 fingerprint 统计，不关联个人。

### Q5b: 我能导出 / 导入我自己的数据吗？
**A**: 可以。在 `/profile` 页底部「数据可携性」面板点「导出我的数据」会下载一个签名 zip（包含你发布的市场需求 / 评价 / 报价 / 社区笔记 / 收藏 + 个人 profile）；点「导入 zip」会把这些内容写回当前账号，跨节点 / 跨账号迁移都能用。Phase 1 上线后还会包含 DID 身份信息。

### Q6: 你们收费吗？
**A**: 当前免费。v0.5 之后会引入市场抽佣。

## 技术

### Q7: 为什么用 Next.js 16 而不是其他框架？
**A**: App Router + RSC + ISR 让 48 页全部 prerender，首屏 LCP < 200ms；同一份代码通过 Capacitor 直接打移动端。

### Q8: 为什么用 Supabase 而不是 Prisma + 自建？
**A**: Supabase 同时提供 Postgres + Auth + Realtime + Storage + RLS + Edge Functions，6 周的工作压到 1 周，团队不需要单独运维数据库。

### Q9: Mastra 跟 LangChain / LlamaIndex 有什么区别？
**A**: Mastra 偏 workflow + agent runtime，第一类支持 MCP 协议，开箱记忆（pgvector 后端）。本项目的 Discovery / Curator / Chat 三层流水线是 Mastra 模式的标准用法。

### Q10: 为什么有这么多 SQL migration？
**A**: 历史迭代 + 渐进式 RLS 收紧；按 `YYYYMMDDNNNNXX_name.sql` 编号，序号越大越新。重放时按序执行即可。

### Q11: 我可以把项目部署到自己的 Supabase 吗？
**A**: 可以。看 [DEPLOYMENT.md §3](DEPLOYMENT.md)。

### Q12: 怎么贡献？
**A**: 看 [CONTRIBUTING.md](../CONTRIBUTING.md)。简而言之：
1. 从 `feat/new-ui` 拉 `feature/YYYYMMDD/<slug>`
2. 写代码 + 测试
3. PR，附上 issue 链接

## 运营

### Q13: 我是企业 / 政府，想谈合作？
**A**: 联系 hello@opc-group.dev。

### Q14: 你们有没有 Roadmap？
**A**: 看 [README §路线图](../README.md#路线图) 与 [openspec/changes/](../openspec/changes/)。

### Q15: 用户协议 / 隐私？
**A**: `/privacy`。我们只存必要的最少数据；匿名 fingerprint 用于去重，不用于追踪个人。

### Q16: 联系方式？
**A**: hello@opc-group.dev · GitHub Discussions · 见 [README §联系](../README.md#联系)
