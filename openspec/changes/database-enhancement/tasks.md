## Tasks

### Phase 1: 数据层统一（data.ts → Supabase）

- [ ] 1.1 创建 seed 脚本：将 data.ts 中的社区、产品、新闻、雷达数据迁移到 Supabase
- [ ] 1.2 首页 `page.tsx`：stats 统计从 Supabase RPC/查询获取
- [ ] 1.3 `/communities` 列表页：从 Supabase `communities` 表读取
- [ ] 1.4 `/communities/[slug]` 详情页：从 Supabase 读取
- [ ] 1.5 `/plaza` 产品列表：从 Supabase `products` 表读取
- [ ] 1.6 `/news` 新闻列表：从 Supabase `news` 表读取
- [ ] 1.7 `/news/[slug]` 详情页：从 Supabase 读取
- [ ] 1.8 `/radar` 雷达列表：从 Supabase `radar_issues` 表读取
- [ ] 1.9 `/radar/[id]` 详情页：从 Supabase 读取
- [ ] 1.10 重构 `data.ts`：仅保留类型定义，移除硬编码数据

### Phase 2: 空页面完善

- [ ] 2.1 `/events` 页面：从 Supabase `events` 表读取，添加 seed 数据
- [ ] 2.2 `/tools` 页面：从 Supabase `tools` 表读取，添加 seed 数据
- [ ] 2.3 `/venues` 页面：从 Supabase `venues` 表读取，添加 seed 数据

### Phase 3: 页面验证与质量修复

- [ ] 3.1 全页面渲染验证（curl/build 无错误）
- [ ] 3.2 修复缺失的 loading.tsx（radar/[id], news/[slug]）
- [ ] 3.3 统一 h1/SEO 语义
- [ ] 3.4 验证所有 API 路由响应

### Phase 4: 归档与提交

- [ ] 4.1 归档已完成的 OpenSpec change (opc-ai-agent-closure)
- [ ] 4.2 数据库迁移清理与验证
- [ ] 4.3 全量代码提交
- [ ] 4.4 更新 SUPABASE.md 文档
