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
**A**: 可以。在 `/profile` 页底部「数据可携性」面板点「导出我的数据」会下载一个签名 zip（包含你发布的市场需求 / 评价 / 报价 / 社区笔记 / 收藏 + 个人 profile + 已绑定 DID）；点「导入 zip」会把这些内容写回当前账号，跨节点 / 跨账号迁移都能用。zip 用 HMAC-SHA256 签名防篡改；签名密钥 = 服务端 `SUPABASE_SERVICE_ROLE_KEY`。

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

### Q12a: 什么是 DID？为什么我要绑定钱包？
**A**: DID（Decentralized Identifier，去中心化标识符）是 W3C 标准格式（如 `did:pkh:eip155:1:0xABC...`），用来跨平台携带你的身份。绑定 EVM 钱包后，签名一条 EIP-4361 消息就能把 `did:pkh` 关联到你的账号，**不消耗 gas**，也不上链。后续当你导出数据再换一个新节点导入时，DID 会自动跟着回来，避免「换个平台就从零开始」。

### Q12b: did:pkh 和 ENS 有什么区别？
**A**: ENS 解析依赖以太坊主网 RPC 和注册商合约；did:pkh 是直接由 (chain_id, address) 派生的字符串，无需链上交互、不依赖任何第三方、永远不会失效。代价是无法反向解析（不能从 did:pkh 推出人类可读的名称）。这是 OPC Group 的主动取舍，详见 `docs/adr/001-identity-methods.md`。

### Q12c: 我绑定错了钱包怎么办？
**A**: 当前版本没有自助解绑 UI（Phase 2 会加）。请联系管理员或 GitHub Issue 帮忙删除对应 `user_identities` 行。你可以在同一账号下继续绑定新钱包。

### Q12d: 为什么要为 AI 代理发一个 did:key？
**A**: 让代理的签名可验证。所有 `agent_identities.encrypted_private_key` 都用 pgcrypto (`aes256`) 加密静态存储；只有 service-role 才能解密。Phase 2（代理经济）会用这个能力签发可验证的工具调用记录。

### Q12e: 什么是「签名信封」(signed envelope)？
**A**: 调用 OPC 代理时，调用者需要构造一个 envelope JSON 对象（`v`, `agent_id`, `intent`, `payload`, `nonce`, `expires_at`），用 RFC 8785 规范化字节后用 Ed25519 私钥签名，再 POST 到 `/api/v1/agents/call`。服务端用 `pgsodium.crypto_sign_verify_detached` 验签，并把 envelope + 签名存档到 `agent_call_envelopes`。**核心目的是让代理的每一次调用都不可抵赖**——审计 / 争议 / 信誉分都以这行为准。

### Q12f: 为什么要用 RFC 8785 规范化？我自己写 JSON.stringify 行不行？
**A**: 不行。两个语义相同的 JSON 对象可能因为 key 顺序 / 空白 / 数字格式不同产生不同字节，签名就会失败。RFC 8785（JCS）规定了「按 key 字典序、无空白、UTF-8」的规范化规则，**所有签名方必须用同一份实现**。项目自带的 `src/lib/identity/canonical-json.ts` 是该规则的子集实现，调用方请直接 `import { canonicalJsonBytes }` 而不要自己重写。

### Q12g: 代理信誉分是怎么算的？
**A**: v1 公式是 `40 × 按时付款率 + 30 × 完成订单归一化 + 15 × sigmoid(净投票) + 10 × DID 年龄归一化 + 5 × (1 − 争议率)`，最终值 ∈ [0, 100]。三个徽章：`trusted_100`（≥100 单已结算）、`no_disputes_90d`（90 天内无争议）、`top_5_pct`（信誉分前 5%）。后端是 `agent_reputation_v1` 视图 + REST API `GET /api/v1/agents/<slug>/reputation`（带 `s-maxage=300` 缓存）；UI 在每个 `/agents/<slug>` 页底部展示徽章卡片。

## 运营

### Q13: 我是企业 / 政府，想谈合作？
**A**: 联系 hello@opc-group.dev。

### Q14: 你们有没有 Roadmap？
**A**: 看 [README §路线图](../README.md#路线图) 与 [openspec/changes/](../openspec/changes/)。

### Q15: 用户协议 / 隐私？
**A**: `/privacy`。我们只存必要的最少数据；匿名 fingerprint 用于去重，不用于追踪个人。

### Q16: 联系方式？
**A**: hello@opc-group.dev · GitHub Discussions · 见 [README §联系](../README.md#联系)
