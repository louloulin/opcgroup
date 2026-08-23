## Why

OPC Group 现有 25+ 公开页 + 23 admin 页，整体功能完整但视觉与交互偏静态，缺少"创业生态平台应有的活力"。Tailwind v4 + shadcn 基础组件就位，但页面间没有统一的动效语言、玻璃质感、暗色体系与排版节奏，访客第一印象是"工具站"而非"生态平台"。

## What Changes

- 统一动效系统：页面切换 / 卡片入场 / 数字滚动 / 滚动渐显（基于 `framer-motion` 或 CSS `@starting-style`）
- 玻璃质感：关键卡片（社区 / 广场 / 雷达）背景 `backdrop-blur + 半透明`，配合 `--glass` 设计 token
- 暗色模式真完整：补齐 25+ 公开页 + admin 全页的 `dark:` 覆盖（目前只 header/footer 完整）
- 排版节奏：H1/H2 视觉层级统一，新增"创业生态"专属插画位与品牌色微动效
- 公共组件升级：`Card / Button / Badge / EmptyState / Skeleton` 5 个核心组件焕新

## Capabilities

### New Capabilities
- `motion-design-system`: 全站动效/玻璃/排版 token 体系
- `dark-mode-coverage`: 暗色模式全站覆盖

### Modified Capabilities
- `admin-routing-fix`: 受益于统一 Card/Badge，不再有视觉漂移
- `sort-toggle`: 列表切换动效

## Impact

- `src/app/globals.css`（新增 design tokens：glass / motion-easing / brand-gradients）
- `src/components/ui/{card,button,badge,empty-state,skeleton}.tsx`
- `src/components/animated-counter.tsx`（动效基础组件）
- 25 个公开页面 + 23 admin 页面的 layout/page 局部样式
