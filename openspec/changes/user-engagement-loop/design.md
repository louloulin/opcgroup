## Context（2026-06-27 真实代码审计）

- `product_likes` 表**已存在**（`supabase/migrations/20260615000001_write_paths.sql`）— 用 `fingerprint` 匿名模式，**不是 auth user_id**
- `src/lib/database.types.ts:552` 已有 product_likes 类型
- **0 个** follows / comments / feed_events 表（grep migrations 0 命中）
- 7 个 list/detail 页都从 `data-service` 读，无点赞 UI
- 现有 product_likes 是 `id TEXT + product_id TEXT + fingerprint TEXT + created_at` 的轻量设计

**对齐的现有 spec**：`mastra-memory-rag`（user_feed_events 可用 vector 检索）

## 关键设计冲突与解决

| 实体 | 原 proposal | 修正后 | 理由 |
|---|---|---|---|
| likes | 多态（target_type, target_id）+ user_id | 扩展 product_likes + fingerprint | 复用现有匿名模式，零登录摩擦 |
| follows | (follower, followee) | **保持原方案**：user_id-based | 用户间关系需要身份 |
| comments | (target_type, target_id, user_id) | user_id **可空** + fingerprint **可空**（任一非空） | 兼容匿名 + 登录评论 |
| user_feed_events | (user_id, ...) | **保持原方案**：user_id-based | 个性化需要身份 |

## Goals / Non-Goals

**Goals**:
- 7 个 entity 全部有 like（polymorphic，复用 fingerprint 模式）
- 公开用户主页 /u/[id]
- 我的主页升级：3 tab（点赞 / 关注 / 粉丝）
- 评论系统 + 嵌套回复（2 层）
- 首页个性化推荐
- feed 事件埋点

**Non-Goals**:
- IM / 私信
- 积分体系
- 付费会员
- 通知系统

## Decisions

### 1. likes 用 polymorphic 扩展现有 product_likes

**决策**: `ALTER TABLE product_likes ADD COLUMN target_type TEXT` + `RENAME COLUMN product_id TO target_id`，加 `(target_type, target_id)` 索引。  
**理由**: 不破坏现有 6 个产品的点赞数据；后续所有 entity 共用一张 likes 表。  
**备选**: 7 张独立 likes 表（events_likes / tools_likes / ...）— 拒绝：7 倍 schema 维护成本。

### 2. follows 强制 auth.users

**决策**: `follower_id UUID REFERENCES auth.users(id) NOT NULL`，CHECK `follower_id != followee_id` 防自关注。  
**理由**: 关注是社交关系，必须可追溯到真人。  
**回退**: 匿名 follow 用 cookie-based fingerprint（暂不做）。

### 3. comments 允许匿名

**决策**: `user_id` 可空 + `fingerprint` 可空，CHECK 至少一个非空。  
**理由**: 降低评论门槛，提高内容产出。  
**风险**: 匿名评论可灌水 → rate limit 5 条/分钟。

### 4. feed 事件埋点用客户端 useEffect

**决策**: LikeButton / 关注按钮 / 详情页 mount 时各发一条 `user_feed_events`。  
**理由**: 不阻塞主流程，失败用 console.error 不抛错。  
**备选**: 服务端 middleware 拦截 — 拒绝：侵入性大、性能差。

### 5. 推荐用 tag 相似度，不用 ML

**决策**: 用户最近 3 次 like 的 `target.tags` 集合 → 加权 Jaccard → top 10。  
**理由**: 零 ML 成本，冷启动友好（按 like_count 兜底）。

## Risks / Trade-offs

- [扩展 product_likes 影响现有 6 个产品] → 加 `target_type` 时默认值 'product'，现有数据无感升级
- [rate limit 5 条/分钟可能误伤] → admin 用户免 rate limit
- [fingerprint 模式无法跨设备同步] → 用户登录后批量迁移 fingerprint likes → user_id likes（Phase 7.1 验证后再做）
- [首页推荐 5 分钟缓存] → 用户点赞后 5 分钟内看不到自己影响推荐 → 接受这个延迟
