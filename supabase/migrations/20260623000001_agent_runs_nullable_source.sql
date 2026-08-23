-- OPC Group 第 8 次迁移：agent_runs.source_id 改成 nullable
-- 背景：cron 同步会跑全量 sources，audit row 没法绑定到单一 source；
-- 之前用 fake UUID "00000000-..." 触发 FK 违规，被 best-effort try/catch 掩盖。
-- 改成 nullable + ON DELETE SET NULL，cron 直接写 null 即可。

ALTER TABLE agent_runs ALTER COLUMN source_id DROP NOT NULL;

-- 重建 FK，允许 SET NULL
DO $$
DECLARE
  c_name text;
BEGIN
  SELECT conname INTO c_name
  FROM pg_constraint
  WHERE conrelid = 'agent_runs'::regclass
    AND contype = 'f'
    AND pg_get_constraintdef(oid) ILIKE '%data_sources%';
  IF c_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE agent_runs DROP CONSTRAINT %I', c_name);
  END IF;
END $$;

ALTER TABLE agent_runs
  ADD CONSTRAINT agent_runs_source_id_fkey
  FOREIGN KEY (source_id) REFERENCES data_sources(id) ON DELETE SET NULL;
