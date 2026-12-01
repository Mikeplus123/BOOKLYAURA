-- ════════════════════════════════════════════════════════════════════════
-- 0007 · Streak rewards: every full 7-day streak earns +1 Premium day
--
-- The browser calls log_activity() when the learner finishes a lesson, a practice or the
-- word cards. The server records *today* (Asia/Tashkent) itself, so days can't be
-- back-dated from the browser. When the streak reaches 7, 14, 21… a reward is granted once:
-- a 'reward' subscription row that starts after any Premium the learner already has.
-- is_premium() and every RLS policy keep working unchanged. Safe to re-run.
-- ════════════════════════════════════════════════════════════════════════

create table if not exists public.activity_days (
  user_id    uuid not null references auth.users(id) on delete cascade,
  day        date not null,
  created_at timestamptz not null default now(),
  primary key (user_id, day)
);

create table if not exists public.streak_rewards (
  user_id    uuid not null references auth.users(id) on delete cascade,
  day        date not null,            -- the day the streak milestone was reached
  streak     int  not null,
  days       int  not null default 1,  -- Premium days granted
  created_at timestamptz not null default now(),
  primary key (user_id, day)
);

alter table public.activity_days  enable row level security;
alter table public.streak_rewards enable row level security;

drop policy if exists "activity_days: read own" on public.activity_days;
create policy "activity_days: read own" on public.activity_days for select using (user_id = auth.uid());
drop policy if exists "streak_rewards: read own" on public.streak_rewards;
create policy "streak_rewards: read own" on public.streak_rewards for select using (user_id = auth.uid());
-- No insert/update policies: rows are written only by log_activity() below.

-- Returns { streak, rewarded, premium_until? }.
create or replace function public.log_activity()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  today date := (now() at time zone 'Asia/Tashkent')::date;
  n int := 0;
  d date;
  base timestamptz;
  until timestamptz;
begin
  if uid is null then return jsonb_build_object('streak', 0, 'rewarded', false); end if;

  insert into public.activity_days (user_id, day) values (uid, today) on conflict do nothing;

  -- consecutive days ending today
  d := today;
  while exists (select 1 from public.activity_days where user_id = uid and day = d) loop
    n := n + 1;
    d := d - 1;
    exit when n >= 400;
  end loop;

  if n > 0 and n % 7 = 0 and not exists (select 1 from public.streak_rewards where user_id = uid and day = today) then
    insert into public.streak_rewards (user_id, day, streak, days) values (uid, today, n, 1);

    -- start after any Premium they already have, so the day is never "lost" inside a paid period
    select greatest(now(), coalesce(max(current_period_end), now())) into base
      from public.subscriptions
     where user_id = uid and status in ('trialing', 'active');

    insert into public.subscriptions as s (user_id, plan, status, provider, provider_ref, current_period_end)
    values (uid, 'streak_reward', 'active', 'reward', uid::text, base + interval '1 day')
    on conflict (provider, provider_ref) do update
      set status = 'active',
          current_period_end = greatest(base, coalesce(s.current_period_end, now())) + interval '1 day',
          cancel_at_period_end = false
    returning current_period_end into until;

    return jsonb_build_object('streak', n, 'rewarded', true, 'premium_until', until);
  end if;

  return jsonb_build_object('streak', n, 'rewarded', false);
end $$;

revoke all on function public.log_activity() from public;
grant execute on function public.log_activity() to authenticated;
