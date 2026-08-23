# Capacitor App 构建命令速查

## Web (现有 SSR 模式 — 不变)
```bash
pnpm build                       # SSR build → .next/，Vercel 部署用
pnpm dev                         # localhost:3010
```

## Android
```bash
pnpm build:app                   # 生成 out/ + android/ 同步
npx cap open android             # 打开 Android Studio → Build APK
```

## iOS (需 macOS)
```bash
pnpm build:app
npx cap open ios                 # 打开 Xcode → Build IPA
```

## 鸿蒙
```bash
pnpm build:app
cp -r out/* harmonyos/entry/src/main/resources/rawfile/
# 用 DevEco Studio 打开 harmonyos/ → Build HAP
```

## API Server
- **Web 生产**：Vercel SSR（已部署 `*.vercel.app`）
- **App**：必须配置 `NEXT_PUBLIC_API_BASE_URL` 指向公网 API Server
- 当前默认：build 时通过 `capacitor.config.ts` + `src/lib/supabase/platform.ts` 自动拼接

## 验证清单
| 平台 | 命令 | 期望输出 |
|---|---|---|
| Web | `pnpm build` | 60+ routes 编译通过 |
| App | `pnpm build:app` | `out/index.html` 存在 + cap sync 成功 |
| Static | `python3 -m http.server` in `out/` | `/`、`/marketplace/`、`/community/placeholder/` 等返回 200 |
