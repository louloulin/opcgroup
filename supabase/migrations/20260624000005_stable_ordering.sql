-- Stable ordering for public pages + dedupe radar issues
-- Background: ADMIN_ANALYSIS_2026-06-24.md §P1 observed reversed/scrambled
-- ordering on /events and /radar because:
--   1. equal `date` / `issue` values fell back to non-deterministic ordering;
--   2. `radar_issues.issue` UNIQUE was added late, legacy rows still hold duplicate
--      issue numbers, so DESC ordering visibly interleaves two "第20期" rows.
--
-- Code-side fix already landed in src/lib/supabase/data-service.ts via secondary
-- ORDER BY columns. This migration adds:
--   • supporting btree indexes so the multi-column ORDER BY is index-backed.
--   • a deterministic deduplication for radar_issues with duplicate `issue`,
--     keeping the most recently created row.
--   • a partial unique safeguard so we never regress.

begin;

-- 1) Deduplicate radar_issues by `issue` keeping latest created_at
with ranked as (
  select id,
         row_number() over (
           partition by issue
           order by created_at desc nulls last, id desc
         ) as rn
  from public.radar_issues
)
delete from public.radar_issues
where id in (select id from ranked where rn > 1);

-- 2) Hard unique constraint (idempotent)
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'radar_issues_issue_unique'
  ) then
    alter table public.radar_issues
      add constraint radar_issues_issue_unique unique (issue);
  end if;
exception when others then
  -- if a duplicate still slipped through, leave the constraint missing and surface via logs
  raise notice 'radar_issues_issue_unique not added: %', sqlerrm;
end $$;

-- 3) Indexes backing the new ORDER BY chains in data-service.ts
create index if not exists communities_created_id_idx on public.communities (created_at desc, id desc);
create index if not exists products_likes_created_id_idx on public.products (likes desc nulls last, created_at desc, id desc);
create index if not exists news_date_created_id_idx on public.news (date desc nulls last, created_at desc, id desc);
create index if not exists events_date_created_id_idx on public.events (date desc nulls last, created_at desc, id desc);
create index if not exists tools_created_id_idx on public.tools (created_at desc, id desc);
create index if not exists venues_created_id_idx on public.venues (created_at desc, id desc);
create index if not exists radar_issues_issue_created_idx on public.radar_issues (issue desc, created_at desc);

commit;
