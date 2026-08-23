-- 20260624000002_admin_exec_sql.sql
-- 创建一个 SECURITY DEFINER 的 exec_sql RPC，让我们能从 admin client 直接执行任意 SQL
-- 用于运维和紧急修复。调用者必须是 service_role 角色（通过 supabase-admin）。

CREATE OR REPLACE FUNCTION public.exec_sql(sql text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_result jsonb;
BEGIN
  -- 只允许 service_role 调用
  IF auth.role() != 'service_role' THEN
    RAISE EXCEPTION 'forbidden: service_role required, got %', auth.role();
  END IF;
  EXECUTE sql INTO v_result;
  RETURN v_result;
EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object('error', SQLERRM, 'detail', SQLSTATE);
END;
$$;
