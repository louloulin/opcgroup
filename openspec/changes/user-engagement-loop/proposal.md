## Why

当前所有用户行为（点赞 / 收藏 / 评论）都是前端 mock，没有持久化。访客看完就走，没有"看-评-追"闭环，无法形成回访。`/profile` 页面只显示当前用户的 Supabase auth metadata，缺关注 / 粉丝 / 历史足迹。

## What Changes

- 新增 4 张表：`likes` / `follows` / `comments` / `user_feed_events`
- 5 个核心实体（社区 / 产品 / 雷达 / 资讯 / 活动）支持点赞、收藏
- 用户主页 `/u/[username]` 或 `/profile/[id]`：展示 ta 的点赞 / 关注 / 粉丝
- 首页 `/` 底部"为你推荐"卡片基于用户最近 3 次行为相似度
- 评论系统：嵌套 2 层（评论 + 回复），支持 Markdown

## Capabilities

### New Capabilities
- `engagement-tables`: likes / follows / comments / user_feed_events 4 张表 + RLS
- `user-profile-page`: 公开用户主页（点赞 / 关注 / 粉丝 tab）
- `personalized-feed`: 首页个性化推荐位
- `nested-comments`: 评论 + 回复系统

### Modified Capabilities
- 受益于所有 list 页（点赞按钮统一组件）
- `/profile` 替换为新版本

## Impact

- 4 张新表 migration（`20260627000001_engagement.sql`）
- `src/components/like-button.tsx`（统一组件）
- `src/components/comment-thread.tsx`
- 5 个 list 页 + 5 个 detail 页接入
