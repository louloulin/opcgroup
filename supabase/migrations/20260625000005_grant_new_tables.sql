-- Grant service_role access to tables created by 20260625000004_apply_missing_tables.sql
-- (extracted_items columns are owned by Postgres; these new tables need explicit GRANT.)

GRANT ALL ON agent_memory TO service_role;
GRANT ALL ON extracted_assets TO service_role;
GRANT ALL ON opc_content_embeddings TO service_role;
