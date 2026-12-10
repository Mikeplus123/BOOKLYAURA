-- ════════════════════════════════════════════════════════════════════════
-- 0008 · Catalogue merchandising: exclusive badge, library order, book of the week/month
--
-- • summaries.is_exclusive — "Eksklyuziv" badge on the card and book page.
-- • site_settings — small admin-owned settings; key "catalog" holds the library order
--   ("manual" | "newest" | "free-first" | "premium-first") and the featured book.
-- • Launch lineup, applied only the first time this runs (when is_exclusive is created):
--   5 free books, the rest Premium; the 3 original books marked exclusive.
--   Re-running the file never overwrites what admins changed afterwards.
--
-- From now on is_free, is_exclusive and sort_order belong to /admin: the repository sync
-- (scripts/sync-content.mts) sets them only when a lesson is first added.
-- ════════════════════════════════════════════════════════════════════════

do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'summaries' and column_name = 'is_exclusive'
  ) then
    alter table public.summaries add column is_exclusive boolean not null default false;

    update public.summaries
       set is_free = slug in (
             'atomic-habits',
             '7-habits-of-highly-effective-people',
             'how-to-win-friends-and-influence-people',
             'rich-dad-poor-dad',
             'the-psychology-of-money'
           ),
           is_exclusive = slug in (
             'atomic-habits',
             '7-habits-of-highly-effective-people',
             'how-to-win-friends-and-influence-people'
           );
  end if;
end $$;

create table if not exists public.site_settings (
  key        text primary key,
  value      jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

drop trigger if exists site_settings_updated on public.site_settings;
create trigger site_settings_updated before update on public.site_settings
  for each row execute function public.set_updated_at();

alter table public.site_settings enable row level security;

drop policy if exists "site_settings: read all" on public.site_settings;
create policy "site_settings: read all" on public.site_settings for select using (true);
drop policy if exists "site_settings: admin insert" on public.site_settings;
create policy "site_settings: admin insert" on public.site_settings for insert with check (public.is_admin());
drop policy if exists "site_settings: admin update" on public.site_settings;
create policy "site_settings: admin update" on public.site_settings for update using (public.is_admin()) with check (public.is_admin());
drop policy if exists "site_settings: admin delete" on public.site_settings;
create policy "site_settings: admin delete" on public.site_settings for delete using (public.is_admin());

insert into public.site_settings (key, value)
values ('catalog', '{"order": "manual", "featured": {"slug": "atomic-habits", "period": "week", "note": ""}}'::jsonb)
on conflict (key) do nothing;
