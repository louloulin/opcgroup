# Tasks: migrate-radar-local-to-flight

## 1. DB config update
- [x] 1.1 UPDATE `opcquan.com 雷达`: kind=`flight`, dataKey=`issues`, mapping { title, urlPathField: issueNo, published_at }
- [x] 1.2 UPDATE `opcquan.com 同城`: kind=`flight`, dataKey=`cities`, enabled=false, last_error 解释字符串数组限制

## 2. Seed 脚本同步
- [x] 2.1 `scripts/seed-real-sources.ts` radar 行 → flight kind + 新 config
- [x] 2.2 同上 local 行 → flight kind + enabled=false

## 3. 验证
- [x] 3.1 `pnpm agent:run` → radar persisted=41, last_run_status=ok
- [x] 3.2 `pnpm agent:status` → radar 显示健康,local 显示 disabled + last_error 解释
- [x] 3.3 production cron 下次自动跑会复用新 config(已 commit push,等 Vercel 部署或手动触发)

## 4. Spec alignment
- [ ] 4.1 三条 REQUIREMENT(Radar RSC 抓取,Local disabled + 解释,seed 一致)被上述 tasks 覆盖
- [ ] 4.2 标完 task 请求 archive
