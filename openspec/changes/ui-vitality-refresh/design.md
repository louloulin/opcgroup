## Context（2026-06-27 真实代码审计）

- 13 个 shadcn 基础组件在 `src/components/ui/`（已 grep 确认）
- `src/app/globals.css` 136 行，通过 Tailwind v4 `@theme inline { ... }` 暴露 design tokens
- **`dark:` 类覆盖率 1/48**（仅 `src/app/(main)/settings/page.tsx`）— 25 公开页 + 23 admin 页几乎全部硬编码浅色
- **0 处** framer-motion / `@keyframes` / `backdrop-blur` / `@starting-style` 引用
- `next-themes` 已通过 `src/components/theme-provider.tsx:6` 接入
- framer-motion **不在 package.json**（原 tasks 假设错）

**对齐的现有 spec**：`mastra-evals` / `mastra-mcp` 暂不重叠；本 change 主要是 UI 层

## Goals / Non-Goals

**Goals**:
- 全站 48 页 `dark:` 覆盖率 ≥ 95%
- 5 个核心组件（Card/Button/Badge/EmptyState/Skeleton）焕新
- 玻璃质感 + 入场动效在 5 个关键页落地
- 动效零 JS 依赖（CSS-only 路径）
- 首屏 JS ≤ 250KB（gzip）

**Non-Goals**:
- 不加 framer-motion（除非 Phase 5 性能瓶颈）
- 不改 shadcn 主题系统
- 不改 SEO / 文案
- 不动数据 / agent 层

## Decisions

### 1. 动效用 CSS-only 路径，不引 framer-motion

**决策**: 用 `@starting-style`（modern）+ `@keyframes`（fallback）+ `animation-delay: calc(var(--i) * 50ms)` 错位。  
**理由**: 48 页全量 framer-motion 增量 ~30KB JS，CSS 路径零成本。  
**回退条件**: Phase 5 性能测试发现真有必要 → 引入 framer-motion。

### 2. 玻璃用 CSS `backdrop-blur` + 半透明 token

**决策**: `--glass-light: rgb(255 255 255 / 0.6)` + `--glass-dark: rgb(20 20 20 / 0.4)`，对应 utility `bg-glass` / `bg-glass-dark`。  
**理由**: Tailwind v4 直接在 `@theme` 暴露，组件层零侵入。

### 3. 暗色覆盖率从 1/48 → 48/48 分批推进

**决策**: 25 公开页优先（用户主路径），23 admin 页次之（admin 用户少）。  
**理由**: 公开页流量高、曝光高，先做。

### 4. 品牌色用 OKLCH 色彩空间

**决策**: `--brand-gradient-1/2/3` 用 `oklch(0.7 0.15 240)` 而非 hex。  
**理由**: Tailwind v4 默认 OKLCH，色相过渡更平滑。

## Risks / Trade-offs

- [暗色覆盖 48 页是大工作量] → 写 `scripts/audit-dark-coverage.mjs` 自动扫，按 `dark:` 类数量排序优先补
- [CSS `@starting-style` 浏览器兼容] → Safari 17.5+ 才支持；fallback 用 `@keyframes` + `opacity: 0 → 1` 渐进
- [backdrop-blur 性能] → 移动端降级：`@media (max-width: 768px) { .glass { backdrop-filter: none; background: var(--glass-solid) } }`
- [动画时间偏好] → 全部动效用 `@media (prefers-reduced-motion: reduce)` 降级为 0ms
