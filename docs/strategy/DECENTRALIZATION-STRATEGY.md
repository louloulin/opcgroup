# OPC Group · Decentralization Strategy (v1.0)

> 把 OPC Group 从「中心化平台」演进为「去中心化 OPC 社区网络」的整体战略与路线图。
>
> 配套： [RFC-001 Decentralized OPC Community](rfc/RFC-001-decentralized-opc-community.md) · [ADR-001 Identity Stack](adr/ADR-001-identity-stack.md) · [ADR-002 Storage Stack](adr/ADR-002-storage-stack.md)

## 1. 战略命题

### 1.1 现状

OPC Group 是一个**单一 Supabase 实例**支撑的中心化产品：

- Next.js + Supabase Auth + Postgres + Vercel + Capacitor
- 7 张内容表 + 6 个 RPC
- 53 个 API 路由
- AI Agent（Mastra）跑在 service-role key 下
- 用户身份 = `auth.users` 邮箱；无 DID、无内容寻址、无联邦、无可携性

### 1.2 目标

构建一个**「一人公司友好的中文去中心化社区网络」**，让：

1. **用户身份可携** —— 用户注销 OPC 也不会丢失作品、关注、声誉
2. **内容可寻址** —— 同一篇文章在 OPC / 备份节点 / 个人仓库都能识别为同一份
3. **节点可联邦** —— 深圳/上海/北京运营方各自部署节点，内容跨节点流通
4. **Agent 是头等公民** —— 每个 AI Agent 有自己的身份、权限边界、收益账户
5. **治理去单一权威** —— 主理人 / 城市节点 / 高声誉用户共同决定内容审核

### 1.3 设计原则（来自研究）

| 原则 | 来源 | 落地 |
| --- | --- | --- |
| **诚实 > 名义** | Pragmatic Decentralization | 不为"上链"而上链，先把 CID + 用户密钥 + 离线备份这三件事做扎实 |
| **中国友好** | Storage × Identity 决策矩阵 | 主存储走 IPFS（公网 gateway 可达），主身份走 Web2 OAuth + DID 桥 |
| **渐进可逆** | Farcaster Snapchain 教训 | 单点 → 联邦 → 完全去中心，每一步都有降级路径 |
| **AI 原生** | Farcaster Ed25519 signer | Agent 用独立密钥、可撤销、可审计，不复用 service-role |
| **退出可携带** | AT Protocol 分离哲学 | 身份 / 托管 / 索引 / 审核四层解耦，用户能完整导出 |

## 2. 技术栈决策

### 2.1 存储

| 层 | 选型 | 理由 |
| --- | --- | --- |
| **热数据** | IPFS + Pinata pinning（公网 gateway 可达） | 内容寻址 / 跨节点可识别 / 公网 gateway 在大陆可达 |
| **冷归档** | Filecoin 自动 deal（每周 cron） | $0.02/GB-year 永久存档，便宜可靠 |
| **可变状态** | 自托管 Postgres（现有） | 短期 mutable state，IPFS 不适合 |
| **Agent 状态** | Ceramic stream 锚定到 Filecoin | 可变 + DID 绑定 + 永久证明 |
| **不用** | Arweave 作为主存储（$5-10/GB 一次付费，AI 高频写不划算） · Walrus（生态太薄） |

### 2.2 身份

| 角色 | 选型 |
| --- | --- |
| **主身份（CN 用户）** | Web2 OAuth（微信 / Telegram / 手机号）+ 派生 `did:web`（OPC 托管恢复）+ 可选 `did:pkh`（自托管钱包） |
| **国际用户** | Web2 OAuth（GitHub / Google）+ 同上派生 |
| **AI Agent** | Ed25519 密钥对（每 agent 一对） + `did:key` 方法 + 在 `agents.identity_did` 表登记 |
| **社区 / 主理人** | `did:web`（绑定社区域名）+ 多签恢复 |
| **不用** | ENS（CN RPC 不可达） · Lens（Polygon 不可达） · Farcaster（Optimism 不可达） |

### 2.3 联邦

参考 Mastodon 联邦模型，但简化：

```
┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│  Node 深圳   │◄───►│  Node 上海   │◄───►│  Node 北京   │
│  opc-sz      │     │  opc-sh      │     │  opc-bj      │
└──────────────┘     └──────────────┘     └──────────────┘
       │                                          │
       ▼                                          ▼
  Pinata / IPFS                              Pinata / IPFS
  (公网 gateway)                             (公网 gateway)
       │                                          │
       └──────────────┬───────────────────────────┘
                      ▼
              ActivityPub gateway
              (联邦桥 / 路由)
```

- **节点标识**：每张内容表加 `node_id`，每行带 `origin_node` + `origin_signature`
- **事件总线**：每节点本地 `events` 表，append-only，签名
- **跨节点同步**：ActivityPub 风格 outbox/inbox（HTTP POST + 签名）
- **冲突解决**：CRDT（最后写胜 + 向量时钟辅助）；同 CID 不去重

### 2.4 治理

| 层级 | 范围 | 机制 |
| --- | --- | --- |
| **平台规则** | 全网 | OPC 团队（v1 仍中心化，但每次决策公开 changelog） |
| **社区自治** | 单个社区 | 社区主理人 + 高声誉用户（>100 rep）多签 |
| **节点运营** | 单节点 | 节点运营方 + 社区主理人投票 |
| **Agent 准入** | 全网 | 模型目录 + 默认模型审核（现有 admin） |

声誉来源（v1）：
- 内容被点赞 +1
- 内容被引用 +3
- 审核无误 +5
- 审核误判 -10
- 被举报经核实 -20

## 3. 路线图（6 个 Phase）

### Phase 0 · 数据可携性 + 内容寻址 — **S 工时，1-2 周**

> **目标：诚实声明「数据归用户」 + 「内容可寻址」**

改动：

| 项 | 文件 | 说明 |
| --- | --- | --- |
| 添加 `content_cid` + `ipfs_uri` | `supabase/migrations/2026XXXX_content_cids.sql` | 7 张内容表全部加列 |
| 添加 `node_id` | 同上 | 默认 `opc-main` |
| 触发器计算 CID | `supabase/migrations/2026XXXX_cid_trigger.sql` | SHA-256 标准化后哈希 |
| 用户数据导出端点 | `src/app/api/v1/me/export/route.ts` | 返回签名 zip |
| 切换 fingerprint 到 signed nonce | `src/lib/supabase/fingerprint.ts` | 用 `did` 派生，跨网络稳定 |

里程碑：**用户能导出全部数据，且任意文章有 CID 跨节点可识别。**

### Phase 1 · 身份层（DID 桥） — **M 工时，2-3 周**

> **目标：用户身份跨平台可识别**

改动：

| 项 | 文件 | 说明 |
| --- | --- | --- |
| `user_identities` 表 | `supabase/migrations/2026XXXX_user_dids.sql` | `(user_id, did, method, primary)` |
| 微信 OAuth 回调 | `src/app/api/auth/wechat/callback/route.ts` | 新路由 |
| 钱包签名登录 | `src/app/api/auth/wallet/route.ts` | EIP-4361 SIWE |
| DID 解析工具 | `src/lib/identity/did.ts` | `did:web` / `did:pkh` 解析 |
| 用户主页展示 DID | `src/app/(main)/profile/page.tsx` | 加 DID badge |

里程碑：**用户能用微信或钱包登录，DID 在 profile 公开。**

### Phase 2 · Agent 身份 + 权限边界 — **M 工时，2-4 周**

> **目标：Agent 不再继承 admin 全部权限**

改动：

| 项 | 文件 | 说明 |
| --- | --- | --- |
| `agents.identity_did` + 密钥表 | `supabase/migrations/2026XXXX_agent_dids.sql` | Ed25519 公钥存表 |
| 工具调用签名 | `src/lib/agent/signed-envelope.ts` | 每次 tool call 带签名 |
| 权限范围表 | `agent_scopes(agent_id, source_id, action)` | grant 表 |
| 撤销 + 审计 | `src/app/admin/(authed)/agent/` | UI + API |

里程碑：**每个 agent 独立密钥，权限范围显式，撤销可生效。**

### Phase 3 · IPFS 集成 — **L 工时，4-6 周**

> **目标：用户上传内容自动到 IPFS，CID 可索引**

改动：

| 项 | 文件 | 说明 |
| --- | --- | --- |
| IPFS 上传客户端 | `src/lib/storage/ipfs.ts` | 封装 Pinata + 本地 fallback |
| 用户头像 / 产品图 | `src/app/(main)/profile/` · `src/components/plaza/` | 上传走 IPFS |
| 内容正文 | 同 Phase 0 的 `content_cid` 列 | 长文本哈希上链 |
| Pin 监控 | `scripts/ipfs-pin-monitor.ts` | 每周检查 pin 状态 |
| Filecoin 归档 | `scripts/filecoin-archive.ts` | 每周一次归档旧内容 |
| 公网 gateway fallback | `src/lib/storage/gateway.ts` | `dweb.link` / `w3s.link` / `cf-ipfs.com` |

里程碑：**所有用户上传内容走 IPFS，公网 gateway 可访问，CID 永久。**

### Phase 4 · 联邦（节点 + ActivityPub 桥） — **L 工时，6-12 周**

> **目标：多节点可同步**

改动：

| 项 | 文件 | 说明 |
| --- | --- | --- |
| `events` 表 + 触发器 | `supabase/migrations/2026XXXX_events_log.sql` | append-only 事件流 |
| 节点注册 / 证书 | `supabase/migrations/2026XXXX_nodes.sql` · `src/lib/federation/registry.ts` | TLS pin + 公钥 |
| Outbox | `src/lib/federation/outbox.ts` | 本节点事件 → 远程节点 |
| Inbox | `src/lib/federation/inbox.ts` | 接收 + 验签 + 入库 |
| ActivityPub 兼容 | `src/app/api/federation/actor/[id]/route.ts` | 用户 actor |
| 节点运营 admin | `src/app/admin/(authed)/nodes/` | UI |

里程碑：**2 个独立节点能同步文章，跨节点用户能互相关注。**

### Phase 5 · 社区自治（主理人 / 声誉 / 投票） — **L 工时，12+ 周**

> **目标：审核不再依赖单一 admin**

改动：

| 项 | 文件 | 说明 |
| --- | --- | --- |
| `moderators` 表 + 选举 | `supabase/migrations/2026XXXX_moderation.sql` | 社区主理人 + 高声誉用户 |
| 投票 / 委托 | `src/lib/governance/voting.ts` | 二次方投票 + 时间锁 |
| 公开审核日志 | `moderation_actions` 表 + `src/app/(main)/audit/` | 全网可查 |
| 声誉系统 | `reputation_events` 表 + 计算 cron | 加分减分规则 |
| Token 奖励（v2 评估） | `src/lib/governance/token.ts` | 暂不实施，预留接口 |

里程碑：**主理人 + 社区共同决定内容审核，全过程公开。**

## 4. 工作流实施（OpenSpec）

每个 Phase 是一个独立 OpenSpec change，按 `openspec/changes/<name>/{proposal,design,tasks}.md` 组织。

```
openspec/changes/
├── 001-data-portability-and-cids/       (Phase 0)
├── 002-did-identity-bridge/             (Phase 1)
├── 003-agent-identity-and-scopes/       (Phase 2)
├── 004-ipfs-storage/                    (Phase 3)
├── 005-federation-nodes/                (Phase 4)
└── 006-community-governance/            (Phase 5)
```

每个 change 必须经：

1. **Proposal** — 背景 / 范围 / 非目标
2. **Design** — 架构决策 / 选型 / 风险
3. **Tasks** — 拆解 + 验收标准
4. **Apply** — 实施（可分批 commit）
5. **Verify** — 跑测试 / 文档
6. **Archive** — 归档到 `openspec/changes/archive/`

## 5. 风险与权衡

| 风险 | 缓解 |
| --- | --- |
| **IPFS gateway 不稳定** | 多 gateway fallback + 本地 IPFS 节点可选 |
| **DID 解析慢** | 缓存层 + 异步 resolver |
| **联邦分裂** | Mastodon 教训：用 CRDT + 公开事件日志 |
| **Agent 滥用** | 速率限制 + 声誉扣分 + 撤销机制 |
| **治理被攻击** | 二次方投票成本 + 时间锁 + 多签 |
| **中国合规** | 存储在国内可访问 gateway；不存敏感数据上链 |

## 6. 不做什么（明确非目标）

- ❌ 不做 NFT profile / ENS（CN RPC 不可达）
- ❌ 不做 token 奖励（v1，Phase 5 评估）
- ❌ 不做链上社交图（性能 / 成本不划算）
- ❌ 不做完全 P2P（v1 联邦 + hub-and-spoke，v2+ 再评估）
- ❌ 不做"Lens 兼容" / "Farcaster 兼容"（用户群体不同）

## 7. 下一步

1. 用户确认战略方向
2. 起草 RFC-001（本文即 RFC-001 草稿）
3. 创建 ADR-001（身份）/ ADR-002（存储）
4. 创建 `openspec/changes/001-data-portability-and-cids/` 作为第一个实施 change
5. 按 OpenSpec 流程 apply → verify → archive

## 8. 关联文档

- [RFC-001 Decentralized OPC Community](rfc/RFC-001-decentralized-opc-community.md)
- [ADR-001 Identity Stack](adr/ADR-001-identity-stack.md)
- [ADR-002 Storage Stack](adr/ADR-002-storage-stack.md)
- [OpenSpec changes 目录](../../openspec/changes/)
- [Code audit report](audit-report.md)（内嵌于 RFC-001）