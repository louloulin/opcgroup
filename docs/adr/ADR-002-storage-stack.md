# ADR-002 · Storage Stack

> 状态： **Accepted**（草案，待 RFC-001 批准后正式生效）
> 日期： 2026-08-23
> 决策者： OPC Group Core Team
> 关联： [RFC-001 Decentralized OPC Community](RFC-001-decentralized-opc-community.md)

## 上下文

OPC Group 用户生成的内容（产品图、文章配图、头像、长文 markdown）需要**内容寻址 + 永久存档 + 中国大陆可达 + 低成本**。当前所有内容存在 Supabase Storage，无 CID，无归档。

候选：

1. IPFS + Filecoin
2. Arweave
3. Ceramic / ComposeDB
4. Walrus
5. Supabase Storage（保持现状）

## 决策

采用**分层方案**：

| 层 | 选型 | 用途 |
|---|---|---|
| **热数据** | IPFS + Pinata pinning | 用户头像 / 产品图 / 文章配图 / 长文 |
| **冷归档** | Filecoin 自动 deal | 每周 cron 把 N 天前的 CID 归档 |
| **可变状态** | Supabase Storage（现状） | 短期 mutable state |
| **Agent 状态** | Ceramic stream + Filecoin 锚 | Agent 配置 / 学习选择器 |
| **本地 fallback** | 自托管 IPFS 节点（可选） | 高可用部署 |

公网 gateway fallback 顺序：`dweb.link` → `w3s.link` → `cf-ipfs.com` → 自托管。

## 后果

### 正面

- ✅ 跨节点可识别：CID 是内容哈希
- ✅ 永久存档：Filecoin $0.02/GB-year 远低于 S3 + Glacier
- ✅ 中国可达：3 个公网 gateway 通常至少 1 个可达
- ✅ 离线后仍可访问：内容不依赖 OPC 服务器
- ✅ 与 DID 集成：DID 可指向 IPFS URI

### 负面

- ❌ 公网 gateway 偶尔不稳（v1 缓解：多 gateway）
- ❌ Filecoin deal 24h 写入延迟（接受：每周归档）
- ❌ IPFS pinning 持续费用（评估：$30-100/月取决于流量）
- ❌ 内容不可变（v1 接受；mutable state 用 Postgres + Ceramic）

### 缓解

| 风险 | 缓解 |
|---|---|
| gateway 不稳 | 多 gateway fallback + 自托管 IPFS 节点（可选） |
| Pinata 涨价 | 评估本地 IPFS 集群；Filecoin 直接 deal |
| 内容不可变 | 新版本生成新 CID；旧 CID 保留 |
| 上传失败 | 重试 3 次 + 队列 + 用户重试 |

## 替代方案

| 方案 | 否决原因 |
|---|---|
| Arweave | $5-10/GB 一次付费；AI 高频写不划算 |
| Ceramic only | 不适合 blob；适合 mutable state 但要做 anchor |
| Walrus | 生态太薄；Sui RPC 在大陆不稳 |
| 保持 Supabase Storage | 无 CID；单点故障；无跨节点识别 |

## 实施

详见 OpenSpec change `004-ipfs-storage/`（待创建）。

主要文件：

- `src/lib/storage/ipfs.ts`
- `src/lib/storage/gateway.ts`
- `scripts/ipfs-pin-monitor.ts`
- `scripts/filecoin-archive.ts`
- `supabase/migrations/2026XXXX_content_cids.sql`（在 Phase 0 实施）