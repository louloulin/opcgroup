## Tasks — file:line precise（基于 2026-06-27 真实代码审计）

### 根因与现状（再确认）

- **13 个 shadcn 基础组件**在 `src/components/ui/`（accordion/badge/button/card/dropdown-menu/input/label/select/separator/sheet/tabs/textarea + ai-badge）
- **`globals.css` 136 行**已有完整 design tokens（color-*, font-*, chart-*），通过 Tailwind v4 `@theme inline` 暴露
- **仅 1 个页面**用了 `dark:` 类（`src/app/(main)/settings/page.tsx`），25+ 公开页 + 23 admin 页暗色全缺
- **0** 处 `framer-motion` / `motion.*` 引用（`grep -r framer src/` 0 命中）
- **0** 处 `@keyframes` / `@starting-style` / `backdrop-blur`（`grep src/` 0 命中）
- **framer-motion 不在 package.json**（`grep framer package.json` 0 命中）— 原 tasks 假设错了
- `next-themes` 已通过 `src/components/theme-provider.tsx:6` 接入，dark mode 切换**机制就位**

### Phase 1: 设计 token 扩展（globals.css）

- [ ] **1.1** `src/app/globals.css` 在 `@theme inline { ... }` 内新增：
  - `--glass-light: rgb(255 255 255 / 0.6)`
  - `--glass-dark: rgb(20 20 20 / 0.4)`
  - `--glass-border-light: rgb(255 255 255 / 0.18)`
  - `--glass-border-dark: rgb(255 255 255 / 0.08)`
  - `--motion-ease: cubic-bezier(0.16, 1, 0.3, 1)`
  - `--motion-spring: cubic-bezier(0.34, 1.56, 0.64, 1)`
  - `--brand-gradient-1: linear-gradient(135deg, oklch(0.7 0.15 240), oklch(0.7 0.15 280))`
  - `--brand-gradient-2: linear-gradient(135deg, oklch(0.7 0.18 30), oklch(0.7 0.18 60))`
  - `--brand-gradient-3: linear-gradient(135deg, oklch(0.7 0.15 160), oklch(0.7 0.15 200))`
- [ ] **1.2** 在 `globals.css` 末尾加 `@starting-style` 支持检测（modern browser）
- [ ] **1.3** 验证：`pnpm dev` 启动后浏览器看 5 个关键页 token 生效

### Phase 2: 核心组件焕新

- [ ] **2.1** `src/components/ui/card.tsx`：默认 `bg-card/80 backdrop-blur-md border` + hover 抬升 `transition-transform hover:-translate-y-0.5`
- [ ] **2.2** `src/components/ui/button.tsx`：新增 `variant="aurora"` 用 `--brand-gradient-1` + `motion-ease` 0.4s 微动效
- [ ] **2.3** `src/components/ui/badge.tsx`：新增 `variant="pulse"`（用于"AI 自动"等活态标签）
- [ ] **2.4** `src/components/empty-state.tsx`：已存在，补 `className` prop + 配 SVG 插画（从 `public/` 选 3 张）
- [ ] **2.5** `src/components/skeleton.tsx`：加 shimmer `@keyframes`（CSS-only）+ 玻璃底色

### Phase 3: 玻璃 + 动效落地关键页（CSS-only 路径，不依赖 framer-motion）

- [ ] **3.1** `src/app/page.tsx`（首页）：hero `<section>` 玻璃 + 数字滚动（用现有 `src/components/animated-counter.tsx`）
- [ ] **3.2** `src/app/(main)/plaza/page.tsx`：产品卡 hover 抬升 + 列表 stagger `@starting-style` + animation-delay
- [ ] **3.3** `src/app/(main)/communities/page.tsx`：城市筛选用 CSS `:has()` + transform
- [ ] **3.4** `src/app/(main)/radar/page.tsx`：刊期卡入场序列 `nth-child(n) { animation-delay }`
- [ ] **3.5** `src/app/agents/page.tsx`：能力卡 stagger 入场

### Phase 4: 暗色全站覆盖（最大缺口，目前 1/25）

- [ ] **4.1** 写 `scripts/audit-dark-coverage.mjs`：扫所有 `src/app/**/page.tsx`，报告每个文件的 `dark:` 类数量
- [ ] **4.2** 跑基线，验证覆盖率 ≤ 5%
- [ ] **4.3** 25 个公开页逐页补 `dark:bg-*` / `dark:text-*` / `dark:border-*`（按 globals.css token）
- [ ] **4.4** 23 admin 页同样补（admin 整体偏浅色，dark: 主要在 card / table / input）
- [ ] **4.5** 跑 audit 验证覆盖率 ≥ 95%

### Phase 5: 验证

- [ ] **5.1** Lighthouse Performance ≥ 90 / A11y ≥ 95（5 个关键页：/, /plaza, /radar, /agents, /admin）
- [ ] **5.2** 截图回归：移动 375 / 平板 768 / 桌面 1440 各 5 张
- [ ] **5.3** `@media (prefers-reduced-motion: reduce)` 降级生效（动效变成 0ms）
- [ ] **5.4** 全量 `pnpm build` 通过；首屏 JS ≤ 250KB（gzip）
- [ ] **5.5** 暗色截图对比：light vs dark 同 5 关键页

### 不做（明确非目标）

- ❌ 加 framer-motion 依赖（CSS-only 已足够，30KB JS 免了）
- ❌ 改 shadcn 主题系统
- ❌ 改 SEO / 文案
- ❌ 改 admin 路由 / 表单（等 ops-admin-polish）
- ❌ 改数据源 / agent（等 content-ecosystem-density）

### 决策回顾

- **CSS-only 动效优先**：`@starting-style`（现代浏览器）+ `@keyframes`（老浏览器 fallback）= 0 字节 JS
- **玻璃用 backdrop-blur**：CSS 自带，0 依赖
- **不引 framer-motion**：30KB JS 不值得，除非 Phase 5 性能测试发现真有必要
- **暗色覆盖率从 1/25 → 48/48**：Phase 4 是这个 change 最大的工作量
