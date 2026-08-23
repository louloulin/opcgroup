## Why

`/admin/sources` 和 `/admin/runs` 是用户最关心的"同步数后台"——admin 在这里判断 cron 是否成功、哪些源失败、能否手动重试。修复 `data_sources.last_error` 列缺失 + `runAgent` 末尾 update 抛出 等根因后,这两个页面的"假象:从未运行"才结束;但**真正的可用性还差**:没有 "Run now" 按钮触发单源立即同步, 没有 7d 同步曲线(只显示当下数字), 没有 source 过滤, 没有失败重试, `/admin/runs` 不能正确识别 cron 触发的"全量同步"行。

## What Changes

- `/admin/sources`: 在每行加 "Run now" 按钮(POST `/api/admin/agent/run` with sourceId),显示真实 last_run_at / last_run_status / last_run_items / last_error
- `/admin/sources`: 顶部加 7d 同步曲线(简易 SVG,按天聚合 agent_runs.items_persisted)
- `/admin/sources`: 失败行加 "重试" 按钮(同 Run now 路径)
- `/admin/runs`: 加 source_id 过滤(下拉 10 个数据源 + "全量同步 (cron)" 项)
- `/admin/runs`: 修复 `data_sources` join 在 source_id=null 时的 null 处理(已修,待 review)
- `/api/admin/agent/run`: 已存在,验证支持单源 sourceId(已支持), 加 response 包含 `triggeredBy: "manual" | "cron"` 字段
- `/api/cron/sync`: 已有 audit row 写入, 修复后 source_id=null 可正常落库(已修)
- 添加 "Run now" 的 audit row(llm_provider="manual"), 让 admin 手动触发也在 `/admin/runs` 看到
- 新增 `scripts/db-smoke.ts` 校验函数: `data_sources.last_run_at` 在 30 秒内被更新 = 端到端真实验证

## Capabilities

### New Capabilities
- `agent-sync-dashboard`: 同步数后台 UI + 后端契约;admin 在 `/admin/sources` 看 last_run 状态,在 `/admin/runs` 看 cron + manual run 的合并时间线,可手动触发单源

### Modified Capabilities
- (无)

## Impact

- **代码**: 改 `src/app/admin/(authed)/sources/page.tsx`(加 button + 7d 曲线), `src/app/admin/(authed)/runs/page.tsx`(加 filter), `src/app/api/admin/agent/run/route.ts`(加 triggeredBy), 改 `src/lib/agent/orchestrator.ts`(支持 manual runId 前缀), 改 `src/app/api/cron/sync/route.ts`(已修)
- **测试**: 新增 `scripts/db-smoke.ts` (SQL 30秒验证)
- **依赖**: 复用现有 supabase-js, 无新增
- **风险**: 中——改 admin UI,需手动验证不破坏现有布局
- **回滚**: 单 commit revert
