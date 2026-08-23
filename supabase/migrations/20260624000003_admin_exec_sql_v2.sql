-- 20260624000003_admin_exec_sql_v2.sql
-- 改写 exec_sql：对 SELECT 返回 rows (jsonb array)，对 DDL/DML 不返回任何东西
-- SECURITY DEFINER；只允许 service_role。

DROP FUNCTION IF EXISTS public.exec_sql(text);

CREATE OR REPLACE FUNCTION public.exec_sql(sql text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_result jsonb;
  v_rows jsonb;
BEGIN
  IF auth.role() != 'service_role' THEN
    RAISE EXCEPTION 'forbidden: service_role required, got %', auth.role();
  END IF;

  -- 尝试作为 SELECT 查询执行
  BEGIN
    EXECUTE 'SELECT jsonb_agg(row_to_json(t)) FROM (' || sql || ') t' INTO v_rows;
    IF v_rows IS NULL THEN v_rows := '[]'::jsonb; END IF;
    RETURN jsonb_build_object('rows', v_rows, 'kind', 'select');
  EXCEPTION WHEN OTHERS THEN
    -- 失败：可能是 DDL/DML，不返回 rows
    RETURN jsonb_build_object('error', SQLERRM, 'sqlstate', SQLSTATE, 'kind', 'ddl');
  END;
END;
$$;
