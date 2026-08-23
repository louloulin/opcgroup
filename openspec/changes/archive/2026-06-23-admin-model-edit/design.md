# Design: admin-model-edit

> 高层 How：让 admin 在 `/admin/models` 列表上点击"编辑"进入 `/admin/models/[id]/edit`，在一个独立的 prefilled 表单里修改 `provider / model_name / base_url / api_key / max_tokens / temperature / enabled`，保存前可点"测试连接"立即验证 API key。

## 1. 现状

- 列表页：`src/app/admin/(authed)/models/page.tsx` 已渲染 `ai_models` 行 + `SetDefaultButton / TestModelButton / ToggleModelButton` 三个 client button，但**没有"编辑"入口**。
- API：`src/app/api/admin/models/[id]/route.ts` 已支持 `PATCH`，接受 `label / model_name / base_url / api_key / max_tokens / temperature / enabled` 字段，写入时同时插入 `audit_log`。
- 测试 API：`src/app/api/admin/models/[id]/test/route.ts` 已实现 `POST` 端点，按 provider 路由到 OpenAI-compat 或 Anthropic adapter，发"ping"，回 `{ok, reply, duration_ms, model}` 或 `{ok:false, error}`，并把 `last_error / last_used_at` 落库。
- 新建表单：`src/app/admin/(authed)/models/new/form.tsx` 已是 client component，复用其 provider 下拉 / Input / Select 结构。

## 2. 目标架构

```
   /admin/models  (list)
        │  row 上的 "编辑" 链接
        ▼
   /admin/models/[id]/edit/page.tsx   (server component)
        │  读 ai_models 行 → 传 props
        ▼
   /admin/models/[id]/edit/form.tsx   (client component)
        │  PATCH /api/admin/models/[id]
        │  POST /api/admin/models/[id]/test  (测试按钮)
        ▼
   Supabase  ai_models   →   resolveMastraModel() 实时生效
   audit_log (action="update", target_table="ai_models")
```

- 不动 PATCH / test 端点（已支持）。
- 不动 list 页面布局，只在右侧 `flex gap-1` 那一行加一个 `<Button asChild><Link href="/admin/models/[id]/edit">编辑</Link></Button>`。
- 复刻 `new/form.tsx` 的字段 / 校验 / 错误渲染，但**所有字段 prefilled**，并且 is_default 不放在 form 里（is_default 切走要用"设为默认"按钮避免误操作）。

## 3. 关键决策

| 决策 | 选 | 理由 |
|---|---|---|
| is_default 是否在编辑表单 | **不放** | is_default 是开关型状态，已有 `SetDefaultButton` 专用入口；编辑表单误勾会清掉别人的默认 |
| 提交后行为 | PATCH → `router.push("/admin/models")` + `router.refresh()` | 跳回列表，让 admin 看到更新后的状态 |
| "测试连接" 按钮位置 | 在 api_key 输入框旁边（带 loading + 结果气泡） | 跟 `TestModelButton` 行为一致；编辑前可验证 key 不破坏生产 |
| api_key 字段留空语义 | **不更新该字段**（PATCH 端点本来就按 `k in body` 过滤） | 避免每次打开页面都把已有 key 覆盖成空字符串 |
| 表单服务端预填 | server component 读行 → 序列化塞 props → client form 用 `useState` 初始化 | 与 new/form 模式一致，避免在 client 用 `useEffect` 二次取数 |
| 404 处理 | `page.tsx` 里查不到行 → `notFound()` | Next.js 语义；列表页点编辑时若被并发删除，落到 not-found 页 |
| 权限 | `requireUser("admin")` 已在 PATCH / test 端点内 | 不再重复鉴权 |

## 4. 字段映射

| ai_models 列 | 表单控件 | prefilled | 提交 payload |
|---|---|---|---|
| `label` | Input | ✓ | `label` |
| `provider` | Select (openai/anthropic/deepseek/minimax/custom) | ✓ | `provider` |
| `model_name` | Input | ✓ | `model_name` |
| `base_url` | Input | ✓（含空字符串） | `base_url`（空 → null） |
| `api_key` | Input password | 空（placeholder 显示 `****` 前 4 + 后 4） | 仅在非空时传 |
| `max_tokens` | Input number | ✓ | `max_tokens` |
| `temperature` | Input number step=0.1 | ✓ | `temperature` |
| `enabled` | checkbox | ✓ | `enabled` |
| `is_default` | —（不在表单） | — | — |

## 5. 文件清单

新增：
- `src/app/admin/(authed)/models/[id]/edit/page.tsx` — server component，loadModel()，notFound()，渲染 header + form
- `src/app/admin/(authed)/models/[id]/edit/form.tsx` — client component，prefilled state，PATCH submit，"测试连接"按钮，错误展示

修改：
- `src/app/admin/(authed)/models/page.tsx` — 在右侧按钮组加 "编辑" 链接按钮，引入 `Pencil` icon
- `src/app/admin/(authed)/models/buttons.tsx` — 不修改（TestModelButton 复用）

不改：
- `src/app/api/admin/models/[id]/route.ts`（已支持）
- `src/app/api/admin/models/[id]/test/route.ts`（已支持）
- `src/lib/auth/server.ts`（不变）

## 6. 测试 / 验证

1. **编译**：`pnpm build` 通过，无 TS / lint 错。
2. **类型 + e2e**：
   - 打开 `/admin/models` 看到每行"编辑"按钮
   - 点击进入 `/admin/models/[id]/edit`，所有字段 prefilled（api_key 框空 + placeholder `sk-…****3F2a` 形态）
   - 改 `label` → 保存 → 跳回列表 → 新 label 可见
   - 改 `api_key` → 不点保存 → 离开页面 → 重新进入 → api_key 仍是旧值（**未提交不写**）
   - 改 `api_key` → 点"测试连接" → 看到 `{ok:true, duration_ms, model}` 气泡
   - 把 `api_key` 改成无效串 → 测试连接 → 看到 `error: "..."` 气泡 + 列表 `last_error` 红条出现
   - 改 `enabled` 取消勾选 → 保存 → 列表显示"禁用" badge
3. **后端**：`pnpm tsx scripts/check-data.ts` 看 `ai_models` 行 `updated_at` 被刷新。
4. **回归**：Mastra agent 仍能在改完 `api_key` 后下一次 `/api/chat` 拉到新 key（已有 `scripts/verify-mastra-model.ts` 覆盖）。

## 7. 风险与回滚

- 风险低：仅新增两个文件 + 改一个 list 页面加一个按钮；不触碰 PATCH / test 端点。
- 回滚：`git revert` 单 commit 即可，schema 不动。
