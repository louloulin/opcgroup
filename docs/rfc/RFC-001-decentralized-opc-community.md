# RFC-001 · Decentralized OPC Community Network

> 状态： **Draft**
> 作者： OPC Group Core Team
> 创建： 2026-08-23
> 关联： [Strategy doc](../strategy/DECENTRALIZATION-STRATEGY.md) · [ADR-001](../adr/ADR-001-identity-stack.md) · [ADR-002](../adr/ADR-002-storage-stack.md)

## 摘要

把 OPC Group 从单一中心化产品演进为一个**联邦式的去中心化 OPC 社区网络**。三件事：

1. **数据可携** —— 用户能完整导出，永不丢失
2. **内容可寻址** —— 同一份内容跨节点可识别
3. **节点可联邦** —— 多城市运营方独立部署，跨节点同步

本 RFC 定义动机、目标、非目标、里程碑。架构选型见 ADR；具体实施见 OpenSpec changes。

## 1. 动机

### 1.1 中心化痛点（来自代码审计）

| 维度 | 当前状态 | 风险 |
| --- | --- | --- |
| 身份 | Supabase Auth，邮箱唯一 | 平台关闭 = 用户消失 |
| 数据 | 单一 Postgres | 单点故障；用户无法导出 |
| 内容寻址 | TEXT/UUID 主键 | 跨节点无法识别同一内容 |
| Agent 身份 | 共用 service-role | 一个 agent 越权 = 全平台 |
| 治理 | 单一 admin | 单点审查 / 单点信任 |

### 1.2 竞品参考（已研究）

| 平台 | 借鉴 | 不借鉴 |
| --- | --- | --- |
| Farcaster | Ed25519 signer 模型（agent 友好） | 链上身份（CN RPC 不可达） |
| Lens | Follow Module = 业务逻辑 | NFT profile（CN 不友好） |
| Bluesky | PDS / Relay / AppView 三层分离 | plc.directory 中心化 |
| Nostr | NIP-05 DNS 验证（自管 handle） | 无审核 / 无发现 |
| Mastodon | 实例自治 + ActivityPub 联邦 | 碎片化 / 无身份可携 |
| CyberConnect | EIP-1271 签名账户 | 小众 / token 波动 |

### 1.3 用户场景

**张三**，深圳 OPC 创业者：

- 在 opc-sz 节点注册，绑定微信 + 钱包（DID）
- 发布产品文章，自动上 IPFS（CID = QmXxx...）
- opc-sh 节点有人点赞，回流到 opc-sz
- 决定迁移到 opc-bj 节点，导出全部数据 → 导入新节点
- 离开 OPC Group：导出 zip + IPNS 解析指针，永久可访问

**李四**，北京 AI Agent 运营方：

- 注册一个 curator agent，Ed25519 密钥对
- 给 agent 授权 `source: opcquan` 抓取权限
- agent 自动抓取 + 入审，不接触其他源
- 被滥用 → 一行代码撤销密钥

## 2. 目标

### 2.1 关键能力

- **G1** 用户能用 OAuth 或钱包登录，DID 在 profile 公开
- **G2** 用户能一键导出全部个人数据
- **G3** 所有用户上传内容有 CID，跨节点 / 备份可识别
- **G4** 每个 AI Agent 有独立身份、权限范围、可撤销
- **G5** 2+ 节点能同步内容，跨节点用户能互相关注
- **G6** 主理人 + 高声誉用户共同审核，过程公开
- **G7** 单节点关闭不影响其他节点和数据

### 2.2 非目标

- ❌ NFT profile / ENS / Lens / Farcaster 兼容
- ❌ 链上社交图（v1 评估）
- ❌ Token 奖励 / DAO 治理（v1）
- ❌ 完全 P2P（v1 联邦 + hub-and-spoke）
- ❌ 100% 中国合规（敏感数据不上链；存储走公网 gateway）

## 3. 架构

```
┌─────────────────────────────────────────────────────────────┐
│                         Visitor                              │
│  Web (Next.js) · Capacitor (Android/iOS/HarmonyOS)           │
└─────────────────────────┬───────────────────────────────────┘
                          │
                          ▼
┌─────────────────────────────────────────────────────────────┐
│                 Node (per-city deployment)                   │
│                                                              │
│  ┌────────────┐ ┌─────────────┐ ┌────────────────────────┐  │
│  │ Web (Next) │ │ Admin (Next)│ │ Federation gateway     │  │
│  └─────┬──────┘ └─────┬───────┘ │  - Outbox → peer nodes │  │
│        │              │         │  - Inbox ← peer nodes  │  │
│        ▼              ▼         │  - ActivityPub bridge  │  │
│  ┌─────────────────────────┐   └──────────┬─────────────┘  │
│  │ Safe* data services     │              │                │
│  │ (Supabase + static fb)  │              │                │
│  └──────┬──────────────────┘              │                │
│         │                                 │                │
│         ▼                                 ▼                │
│  ┌──────────────────────────────────────────────────────┐  │
│  │              PostgreSQL (per-node)                    │  │
│  │  · content tables (with content_cid, node_id)         │  │
│  │  · user_identities (DID bridge)                       │  │
│  │  · agents (identity_did, scopes)                      │  │
│  │  · events (append-only signed log)                    │  │
│  │  · moderators / reputation / moderation_actions      │  │
│  │  · nodes (peer registry)                              │  │
│  └─────────────┬────────────────────────┬────────────────┘  │
│                │                        │                   │
└────────────────┼────────────────────────┼───────────────────┘
                 │                        │
                 ▼                        ▼
       ┌─────────────────────┐    ┌─────────────────────┐
       │  IPFS (per-node)    │    │  Federation peers   │
       │  · Hot: local node  │    │  · opc-sh, opc-bj   │
       │  · Pin: Pinata      │    │  · TLS + pubkey pin │
       │  · Archive: Filecoin│    │  · CRDT merge       │
       └─────────────────────┘    └─────────────────────┘
```

详见 [DECENTRALIZATION-STRATEGY.md](../strategy/DECENTRALIZATION-STRATEGY.md) §2。

## 4. 实施阶段

6 个 Phase（详见 strategy doc §3）：

| # | 名称 | 工时 | 状态 |
|---|---|---|---|
| 0 | 数据可携 + 内容寻址 | S | ⏳ Proposal |
| 1 | DID 身份桥 | M | ⏳ |
| 2 | Agent 身份 + 权限 | M | ⏳ |
| 3 | IPFS 集成 | L | ⏳ |
| 4 | 联邦（节点） | L | ⏳ |
| 5 | 社区自治 | L | ⏳ |

每个 Phase 是一个 OpenSpec change（`openspec/changes/00X-*`）。

## 5. 风险与权衡

| 风险 | 缓解 |
|---|---|
| IPFS gateway 不稳定 | 多 gateway fallback + 本地节点可选 |
| DID 解析慢 / 失败 | 缓存 + 异步 resolver |
| 联邦分裂 | CRDT + 公开事件日志 |
| Agent 滥用 | 速率限制 + 声誉扣分 + 撤销 |
| 治理被攻击 | 二次方投票 + 时间锁 + 多签 |
| 中国合规 | 国内可达 gateway；敏感数据不上链 |

## 6. 成功度量

| 指标 | 目标 |
|---|---|
| 用户导出成功率 | > 99% |
| 跨节点 CID 命中率 | > 95% |
| 联邦同步延迟 | < 30s (P95) |
| Agent 越权事件 | 0 |
| 节点离线后恢复时间 | < 1h |
| 治理决策平均时长 | < 72h |

## 7. 开放问题

- [ ] 自管 IPFS 节点 vs Pinata SaaS 的成本对比（Phase 3 决定）
- [ ] ActivityPub vs 自研联邦协议的复杂度（Phase 4 决定）
- [ ] 声誉算法的具体权重（Phase 5 设计）
- [ ] Token 奖励是否引入（Phase 5 后评估）

## 8. 决策记录

- 2026-08-23：RFC 起草
- 待批准