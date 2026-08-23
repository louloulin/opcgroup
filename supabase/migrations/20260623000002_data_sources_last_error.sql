-- OPC Group 第 9 次迁移：data_sources 加 last_error 列
-- 背景：runAgent() 末尾 update 包含 last_error，但远程 schema 缺这列
-- (migration 2 没建，6 用 IF NOT EXISTS 不会 ALTER)，导致整个 update 抛错被
-- try/catch 吞掉，last_run_at/status/items 永远写不进去。/admin/sources
-- 因此一直显示 "从未运行"，即便实际跑过几十次。

ALTER TABLE data_sources ADD COLUMN IF NOT EXISTS last_error TEXT;
