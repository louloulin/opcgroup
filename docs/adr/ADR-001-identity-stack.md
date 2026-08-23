# ADR-001 · Identity Stack

> 状态： **Accepted**（草案，待 RFC-001 批准后正式生效）
> 日期： 2026-08-23
> 决策者： OPC Group Core Team
> 关联： [RFC-001 Decentralized OPC Community](RFC-001-decentralized-opc-community.md)

## 上下文

OPC Group 需要一个**中国友好、可携带、与 AI Agent 兼容**的身份层。当前 Supabase Auth 仅支持邮箱/手机，不支持跨平台身份、DID、Agent 身份。

候选：

1. ENS（以太坊主网）
2. Lens Profile NFT
3. Farcaster ID
4. Web2 OAuth + DID bridge
5. Nostr secp256k1 keypair

## 决策

采用 **方案 4：Web2 OAuth + DID bridge**，按以下规则派生：

| 用户类型 | 主身份 | 可选层 |
| --- | --- | --- |
| 中国大陆个人 | 微信 OAuth / 手机号 | 自托管钱包 → `did:pkh` |
| 国际个人 | GitHub / Google OAuth | 同上 |
| AI Agent | Ed25519 密钥对 | `did:key` 直接用 |
| 社区 / 主理人 | OAuth + 域名持有证明 | `did:web` |
| 节点运营方 | OAuth + TLS 证书 | `did:web` |

DID 解析全部本地缓存 + 异步 fallback。

## 后果

### 正面

- ✅ 中国大陆用户零摩擦：微信已是日常
- ✅ 跨平台可携带：DID 是 W3C 标准，任何应用可解析
- ✅ AI Agent 原生：Ed25519 + `did:key` 简单高效
- ✅ 无需用户理解 seed phrase / 钱包
- ✅ 国际用户也能用 GitHub/Google 进入

### 负面

- ❌ 主身份仍托管于 OPC（web2 OAuth 由 Supabase 处理）
- ❌ DID 解析需要新增基础设施
- ❌ Web2 OAuth 提供方仍是中心化（微信、Google）
- ❌ Agent 密钥若丢失 = 身份永久丢失（需 backup 流程）

### 缓解

| 风险 | 缓解 |
|---|---|
| 主身份托管 | 用户可绑定钱包 → 升级为自托管 `did:pkh` |
| 微信服务中断 | 支持手机号 + Telegram + GitHub 多种 OAuth |
| Agent 密钥丢失 | 强制生成时打印 / 下载 backup；提供代理恢复 |

## 替代方案

| 方案 | 否决原因 |
|---|---|
| ENS | 主网 RPC 在大陆不可达；新手注册成本 $5+ |
| Lens | Polygon RPC 不可达；NFT 模型对普通用户太重 |
| Farcaster | Optimism RPC 不可达；Warpcast 在大陆不可访问 |
| Nostr only | 无审核 / 无发现；DX 极差，普通用户不愿用 |

## 实施

详见 OpenSpec change `002-did-identity-bridge/`（待创建）。

主要文件：

- `supabase/migrations/2026XXXX_user_dids.sql`
- `src/lib/identity/did.ts`
- `src/app/api/auth/wechat/callback/route.ts`
- `src/app/api/auth/wallet/route.ts`
- `src/app/(main)/profile/page.tsx`（展示 DID）