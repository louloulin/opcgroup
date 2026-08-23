# Brainstorm Summary

- Change: mastra-api-key-runtime-truth
- Date: 2026-06-24

## 确认的技术方案

基于 `design.md` D1–D6 + 本轮精化 D7–D10：

- **D1** sentinel `{ kind: "none", reason: "no_real_model_configured" }` 替代 `null` ✓
- **D2** PATCH `/api/admin/models/[id]/default` 在 0 real default 时 409 拒绝 ✓
- **D3** smoke 脚本走 `--key` 或 env，不读 DB 已存真 key ✓
- **D4** `key_state` 标签做在 server component ✓
- **D5** `EditModelForm` provider 切换 `userTouchedModelName/BaseUrl` 保护 ✓
- **D6** SOP 写进 `docs/ARCHITECTURE.md` ✓
- **D7** 测试策略 = integration (smoke, 含 inline resolver 单元断言) + admin UI 截图验收
- **D8** 部署顺序 = sentinel (向后兼容) → PATCH 409 → UI 修复 → 文档
- **D9** Spec Patch = 在 `mastra-model-runtime-override` 加 "Default toggle preserves invariant" Scenario
- **D10** 不引入新 devDep（无 vitest/jest）— 项目目前零 test runner，加 vitest 会带 ~30+ 依赖和 1 个配置文件

## D7 调整：去掉独立 unit test 档

**原计划**: `src/mastra/model-resolver-db.test.ts` 6 case，vitest 跑
**新发现**: 项目 `package.json` **没有** `vitest / jest / @types/jest` 任何 test runner，零 `*.test.ts` 文件
**调整**: 把 resolver 单元断言**内联到 `scripts/verify-mastra-key-e2e.ts` 的 step 0**（在真 LLM 跑之前），用 `node:assert` 跑 4 个无网络断言：
- 0a: 不传 env，无 DB 行（mock 模式）→ return `{ kind: "none" }`
- 0b: DB 有 placeholder 行 → return `{ kind: "none" }`（即使 is_default=true）
- 0c: DB 有 real default → return `ModelSpec`，apiKey 末 4 位匹配
- 0d: env `DEEPSEEK_API_KEY=sk-fake` → return env model

这样不需要 vitest 也不破坏 "无新依赖" 约束，同时保证 resolver 边界有自动化覆盖。

## 关键取舍与风险

| 取舍 | 选定 | 弃用 | 原因 |
|---|---|---|---|
| 无 real model 时怎么表示 | sentinel `{ kind: "none", reason }` | `null` / throw | caller 已有 string 分支，加 sentinel 一致；throw 让 hot path 全要 try/catch |
| default 切换 invariant 在哪守 | PATCH 路由入口 (`countOtherRealDefaults()`) | DB trigger / UI 禁用按钮 | DB trigger 跨 service 不便，UI 绕过 curl 即失效 |
| smoke 脚本从哪拿 key | `--key` / `MASTRA_TEST_API_KEY` env | 读 DB 已存 key | 不打印用户付费凭据 |
| `key_state` 在哪渲染 | server component (`page.tsx` 直接 `startsWith("__set_")` 算) | client useEffect | 避免 hydration 闪烁；零 client JS |
| form 切换 provider 时 base_url 怎么处理 | 总是建议新值，除非用户手改 | 保留旧值 | 旧值会和 provider 不匹配，PATCH 必坏 |
| Operational SOP 放哪 | `docs/ARCHITECTURE.md` "AI Models" 段 | 新建 `docs/SOP-*.md` | 集中文档不过期 |
| 测试覆盖深度 | smoke 脚本 step 0 (resolver inline) + step 1-4 (真 LLM) + admin UI 截图 | 引入 vitest | 项目无 test runner，加 vitest 牵涉 ~30 依赖；smoke step 0 已覆盖关键分支 |
| 测试运行载体 | 现有 `tsx scripts/*.ts` 习惯（已有 ~10 个 seed/check 脚本用此模式） | vitest | 一致性 |

| 风险 | 等级 | Mitigation |
|---|---|---|
| R1: sentinel 引入后所有 caller 要改 | 中 | PR 里 grep 全 caller；TypeScript discriminated union 让 TS 帮 catch |
| R2: smoke 写脏 `agent_runs` 表 | 低 | 脚本 step 5 cleanup；本次 run 标 `tag="verify-e2e"` |
| R3: PATCH 409 让 admin 卡死 | 低 | 错误消息明确 "先把另一个 real default 设上" |
| R4: form 强制覆盖误改用户已改对的值 | 低 | `userTouchedModelName/BaseUrl` state 守门 |
| R5: docs SOP 与代码漂移 | 中 | SOP 写进 `ARCHITECTURE.md` 同 PR；PR 描述引用 SOP 行号 |
| R6: chat route 错误信息暴露 key | 低 | `hint` 字段不包含 key；只指 `/admin/models` |
| R7: smoke step 0 用 mock 测 resolver 但生产路径可能不同 | 低 | step 0 只测纯函数（env var / placeholder 字符串判断），不 mock DB；step 1 仍走真 DB |

## 测试策略

### Step 0 (inline, smoke 脚本内, 无网络)
4 个 resolver 单元断言，run 在真 LLM 之前，失败立即 exit。覆盖：
- sentinel 路径
- placeholder 路径
- DB 真实 default 路径
- env fallback 路径

### Step 1-4 (smoke 脚本, 真 LLM)
- 1: PATCH 真 key
- 2: `resolveMastraModel()` 返回值校验
- 3: 真 provider 调用，reply 非空
- 4: `runAgent()` 跑一个启用源，`agent_runs.llm_provider` = 真 provider

### Admin UI 截图（手动 / 后续 Playwright）
- `/admin/models` 渲染 `key_state` 真实/琥珀/红 badge
- banner "N rows have placeholder API keys"
- 编辑 → 填 key → 保存 → 测试 → 设默认 → sources 立即手动同步 → `last_persisted_count` 涨
- 异常：把唯一 real default 改 placeholder → banner + cron `last_error="no_real_model_configured"`

## Spec Patch

回写 `openspec/changes/mastra-api-key-runtime-truth/specs/mastra-model-runtime-override/spec.md`，在 "Default model source" Requirement 末尾追加 1 个 Scenario：

```markdown
#### Scenario: Default toggle preserves invariant
- **WHEN** admin calls `PATCH /api/admin/models/[id]/default` to set a placeholder row as the new default
- **AND** no other row has `is_default=true AND enabled=true AND api_key NOT LIKE '__set_%'`
- **THEN** the API returns HTTP 409 with `error: "no_other_real_default_exists"`
- **AND** the UI shows the message "先把另一个真实 key 的行设为默认，再禁用当前的"
```

不开新 capability，不改 `mastra-api-key-runtime-truth` 自有 spec。

## Migration / 部署顺序

1. PR 1: D1 + D7 step 0 (resolver unit inline) + smoke step 1-4（**向后兼容**：`null` 返回仍存在）
2. PR 2: D2 PATCH 409 + D4 `key_state` 列表
3. PR 3: D5 form provider 切换
4. PR 4: D6 SOP 文档 + D3 接 `pnpm verify` 链
5. PR 5: Vercel 部署

每 PR 独立可 revert。CI 不接强门禁。

## 实施预计

- 代码改动：~250 行新增 + ~80 行修改
- 测试代码：内联在 smoke 脚本里，~80 行
- 文档：~80 行 SOP
- 部署：Vercel auto-deploy
- **新依赖：0** ✓

## 待用户确认（1c 阻塞点）

- [ ] 同意 D7 调整（去掉独立 vitest，resolver 单元断言内联到 smoke step 0）
- [ ] 同意 D8 5-PR 部署顺序
- [ ] 同意 D9 Spec Patch 内容
- [ ] 同意 D10 零新依赖
- [ ] smoke 脚本默认 provider 是 DeepSeek（vs Anthropic）—— 取决于你手头哪个有真 key
- [ ] 有没有要改的 D1–D6 决策
