## Tasks — file:line precise（基于 2026-06-27 真实代码审计）

### 根因与现状（再确认）

- **`product_likes` 表已存在**（`supabase/migrations/20260615000001_write_paths.sql` 第 1 个 CREATE TABLE）— 用 `fingerprint` 匿名（**不是 auth user_id**）
- `src/lib/database.types.ts:552` 已有 product_likes 类型
- **0 个 follows / comments / feed_events 表**（grep migrations 0 命中）
- 5 个 list/detail 页（news/plaza/radar/communities/events/tools/venues）都从 `data-service` 读，无点赞 UI
- 现有 `product_likes` 是 TEXT id + TEXT product_id + TEXT fingerprint 的轻量设计

### 设计调整（基于现有 fingerprint 模式，不强制 auth）

| 实体 | 模式 | 理由 |
|---|---|---|
| **likes** | 扩展 product_likes 为 polymorphic（`target_type` + `target_id` + `fingerprint`） | 复用现有匿名模式，零登录摩擦 |
| **follows** | 强制 auth（`follower_id` + `followee_id`） | 用户间关系需要身份 |
| **comments** | `user_id` 可空 + `fingerprint` 可空（任一非空） | 兼容匿名评论 + 登录评论 |
| **user_feed_events** | 强制 auth（`user_id` + `event_type` + `target_type` + `target_id`） | 个性化需要身份 |

### Phase 1: 数据层（4 张新表 + 1 张扩展）

- [ ] **1.1** 新增 migration `supabase/migrations/20260627000001_engagement.sql`：
  ```sql
  -- 1. 扩展 product_likes 为 polymorphic
  ALTER TABLE product_likes ADD COLUMN IF NOT EXISTS target_type TEXT NOT NULL DEFAULT 'product';
  ALTER TABLE product_likes RENAME COLUMN product_id TO target_id;
  CREATE INDEX IF NOT EXISTS idx_likes_target ON product_likes(target_type, target_id);
  CREATE INDEX IF NOT EXISTS idx_likes_fingerprint ON product_likes(fingerprint);
  
  -- 2. follows (auth)
  CREATE TABLE IF NOT EXISTS follows (
    follower_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    followee_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (follower_id, followee_id),
    CHECK (follower_id != followee_id)
  );
  CREATE INDEX IF NOT EXISTS idx_follows_followee ON follows(followee_id);
  
  -- 3. comments (polymorphic, 匿名 + 登录)
  CREATE TABLE IF NOT EXISTS comments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    target_type TEXT NOT NULL,
    target_id TEXT NOT NULL,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    fingerprint TEXT,
    parent_id UUID REFERENCES comments(id) ON DELETE CASCADE,
    content TEXT NOT NULL CHECK (length(content) > 0 AND length(content) <= 2000),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (user_id IS NOT NULL OR fingerprint IS NOT NULL)
  );
  CREATE INDEX IF NOT EXISTS idx_comments_target ON comments(target_type, target_id, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_comments_parent ON comments(parent_id);
  
  -- 4. user_feed_events
  CREATE TABLE IF NOT EXISTS user_feed_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    event_type TEXT NOT NULL CHECK (event_type IN ('like','follow','view','comment','search')),
    target_type TEXT,
    target_id TEXT,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );
  CREATE INDEX IF NOT EXISTS idx_feed_user_time ON user_feed_events(user_id, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_feed_target ON user_feed_events(target_type, target_id);
  ```
- [ ] **1.2** 4 张表 RLS（service_role 全部 ALL；用户只读/写自己的）
- [ ] **1.3** `pnpm db:types` 重生成 TS 类型
- [ ] **1.4** 写 seed `scripts/seed-engagement.ts`：给 16 社区 + 6 产品 + 5 雷达各注入 10-50 likes（用 fake fingerprints）

### Phase 2: 统一 LikeButton 组件

- [ ] **2.1** `src/components/like-button.tsx`（新）：`<LikeButton target_type target_id initial_count />` 客户端组件 + 乐观更新
- [ ] **2.2** 复用 `src/components/fingerprint-provider.tsx`（如不存在则新建，存 localStorage fingerprint）
- [ ] **2.3** 接入 7 个 list 页（news/plaza/radar/communities/events/tools/venues）+ 7 个 detail 页（如有）

### Phase 3: 用户主页（auth-based）

- [ ] **3.1** `src/app/(main)/u/[username]/page.tsx`（新）：基础信息 + 3 tab（点赞 / 关注 / 粉丝）
- [ ] **3.2** `src/app/api/users/[id]/follow/route.ts`（新）：POST follow / DELETE unfollow
- [ ] **3.3** `src/app/(main)/profile/page.tsx` 升级：3 tab + follow 计数
- [ ] **3.4** 用户主页 + 我的主页 UI 用 motion stagger（等 ui-vitality-refresh）

### Phase 4: 评论系统

- [ ] **4.1** `src/components/comment-thread.tsx`（新）：递归渲染嵌套评论（最多 2 层）
- [ ] **4.2** `src/app/api/comments/route.ts`（新）：POST 创建 / DELETE 自己的
- [ ] **4.3** `src/app/api/comments/[id]/route.ts`（新）：PATCH / DELETE
- [ ] **4.4** rate limit：每用户/fingerprint 每分钟 ≤ 5 条（用 Upstash Redis 或 in-memory LRU，Phase 7.2 再选型）
- [ ] **4.5** Markdown 渲染：用 `react-markdown` + `remark-gfm`（需新增依赖）

### Phase 5: 个性化推荐

- [ ] **5.1** `src/components/recommend-section.tsx`（新）：首页"为你推荐"组件
- [ ] **5.2** `src/app/api/recommend/route.ts`（新）：基于用户最近 3 次 like 的 tag 集合 → 加权 Jaccard → top 10
- [ ] **5.3** 5 分钟缓存（用 `unstable_cache`）
- [ ] **5.4** 冷启动：未登录用户看到"热门 10 条"（按 like_count 排序）

### Phase 6: feed 事件埋点

- [ ] **6.1** 客户端组件挂 `useEffect` 在 mount 时发 `user_feed_events`（type=view）
- [ ] **6.2** LikeButton 点赞成功时发 `user_feed_events`（type=like）
- [ ] **6.3** 关注按钮发 `user_feed_events`（type=follow）
- [ ] **6.4** 失败埋点：网络错误用 console.error，不阻塞主流程

### Phase 7: 验证

- [ ] **7.1** 端到端：注册 → 登录 → 点赞 news → 看 user_feed_events 有一条 → 看 /u/[id] 主页显示
- [ ] **7.2** RLS 验证：未登录用户 SELECT 公开 likes，SELECT follows 受限
- [ ] **7.3** 性能：like API P95 ≤ 200ms（5 并发）
- [ ] **7.4** migration 应用：本地 `pnpm db:reset` 跑通，远程 `supabase db push` 不冲突
- [ ] **7.5** rate limit 实测：连续 6 次评论第 6 次 429

### 不做（明确非目标）

- ❌ IM / 私信
- ❌ 积分体系
- ❌ 付费会员
- ❌ 通知系统（用现有 notification-bell 但不动逻辑）

### 关键决策

- **likes 用 fingerprint**（不是 auth user_id）— 复用现有 product_likes 模式，零登录摩擦
- **follows 强制 auth** — 用户间关系需要身份
- **comments 允许匿名** — 降低评论门槛
- **4 张表 1 个 migration** — 原子性，避免部分应用导致 schema 漂移
