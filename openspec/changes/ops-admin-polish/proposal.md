## Why

`ADMIN_ANALYSIS_2026-06-24.md` 已识别 5 个真 404 + 12+ 个 admin UI/UX 问题：表单字段不全、空态难读、dashboard 数据不实时、sidebar 漂移、加载态缺失。本次聚焦"修完已知问题 + dashboard 真实可读"。

## What Changes

- 修 5 个 404 路由：`/admin/radar_issues` / `/admin/content/{events,tools,venues}` 路径对齐
- 补 admin 全页 loading.tsx / error.tsx / empty-state
- `/admin` dashboard 真实可读：接入 `agent_runs` 最近 24h 数据 + 各 source 健康度
- 表单字段补全：events / tools / venues / communities 的 new / edit 表单
- sidebar 整理：去除 404 链接，按"运营 / 内容 / 智能体 / 系统"分组

## Capabilities

### New Capabilities
- `admin-dashboard-real`: dashboard 接入真实数据
- `admin-form-completeness`: 所有 CRUD 表单字段对齐 DB schema

### Modified Capabilities
- `admin-routing-fix`：本 change 涵盖该 spec 所有 5 个 requirement
- `source-kind-completeness`：补 flight + html-scrape 选项 UI

## Impact

- 23 个 admin 页面局部修复
- 5 个表单组件补字段
- `src/components/admin/sidebar.tsx` 重构
- `src/app/admin/page.tsx` 真实数据接入
