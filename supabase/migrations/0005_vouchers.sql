-- ════════════════════════════════════════════════════════════════════════
-- 0005 · Voucher payments (card transfer → Telegram check → voucher)
--
-- Flow
--   1. A signed-in learner picks a plan on /premium. The server calls create_voucher_order(),
--      which returns a short check code like BK-7KQ2M9 and the exact amount to transfer.
--   2. They transfer the money to the card and send the check code + screenshot to the Telegram admin.
--   3. The admin finds the order in /admin and presses "Tasdiqlash": admin_approve_order() mints a
--      single-use voucher, redeems it for the buyer straight away and extends their Premium.
--   4. Vouchers for gifts / promos are minted with admin_create_vouchers(); anyone signed in can
--      redeem one once with redeem_voucher() before it expires (7 days by default).
--
-- Premium itself is a row in public.subscriptions (provider 'voucher', one row per user), so
-- is_premium() and every RLS policy that already uses it work unchanged.
-- Safe to re-run.
-- ════════════════════════════════════════════════════════════════════════

-- ─── tables ─────────────────────────────────────────────────────────────────
create table if not exists public.voucher_orders (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique,                       -- the "check" code the buyer sends, e.g. BK-7KQ2M9
  user_id     uuid not null references auth.users(id) on delete cascade,
  email       text,
  plan        text not null check (plan in ('m1', 'm3', 'm12')),
  months      int  not null check (months in (1, 3, 12)),
  amount_uzs  int  not null check (amount_uzs > 0),
  status      text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  voucher_id  uuid,
  admin_note  text,
  decided_by  uuid references auth.users(id) on delete set null,
  decided_at  timestamptz,
  created_at  timestamptz not null default now()
);
create index if not exists voucher_orders_user_idx on public.voucher_orders (user_id, created_at desc);
create index if not exists voucher_orders_status_idx on public.voucher_orders (status, created_at desc);

create table if not exists public.vouchers (
  id              uuid primary key default gen_random_uuid(),
  code            text not null unique,                   -- BOOK-XXXX-XXXX
  months          int  not null check (months between 1 and 36),
  order_id        uuid references public.voucher_orders(id) on delete set null,
  note            text,
  created_by      uuid references auth.users(id) on delete set null,
  created_at      timestamptz not null default now(),
  expires_at      timestamptz not null default now() + interval '7 days',
  redeemed_by     uuid references auth.users(id) on delete set null,
  redeemed_email  text,
  redeemed_at     timestamptz,
  revoked_at      timestamptz
);
create index if not exists vouchers_created_idx on public.vouchers (created_at desc);

do $$ begin
  alter table public.voucher_orders
    add constraint voucher_orders_voucher_fk foreign key (voucher_id) references public.vouchers(id) on delete set null;
exception when duplicate_object then null; end $$;

-- Failed redemption attempts, for brute-force protection.
create table if not exists public.voucher_attempts (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users(id) on delete cascade,
  created_at  timestamptz not null default now()
);
create index if not exists voucher_attempts_user_idx on public.voucher_attempts (user_id, created_at desc);

-- ─── row-level security ─────────────────────────────────────────────────────
-- Learners read their own orders. Nobody writes these tables directly: everything goes through
-- the security-definer functions below.
alter table public.voucher_orders   enable row level security;
alter table public.vouchers         enable row level security;
alter table public.voucher_attempts enable row level security;

drop policy if exists "voucher_orders: own or admin read" on public.voucher_orders;
create policy "voucher_orders: own or admin read" on public.voucher_orders
  for select using (user_id = auth.uid() or public.is_admin());

drop policy if exists "vouchers: admin read" on public.vouchers;
create policy "vouchers: admin read" on public.vouchers
  for select using (public.is_admin());

revoke insert, update, delete on public.voucher_orders, public.vouchers, public.voucher_attempts from anon, authenticated;
grant select on public.voucher_orders, public.vouchers to authenticated;

-- ─── helpers ────────────────────────────────────────────────────────────────
-- Random code from an unambiguous alphabet (no 0/O, 1/I). 32 symbols, so each random byte
-- maps evenly (256 % 32 = 0). Uses gen_random_uuid() as the random source: no extension needed.
create or replace function public._random_code(p_len int)
returns text language plpgsql volatile set search_path = public as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  bytes bytea := uuid_send(gen_random_uuid()) || uuid_send(gen_random_uuid());
  out text := '';
  i int;
begin
  if p_len > 20 then raise exception 'code too long'; end if;
  -- Skip the UUID version/variant bytes (6, 8, 22, 24), which are not fully random.
  i := 0;
  while length(out) < p_len loop
    if i not in (6, 8, 22, 24) then
      out := out || substr(alphabet, (get_byte(bytes, i) % 32) + 1, 1);
    end if;
    i := i + 1;
  end loop;
  return out;
end $$;

create or replace function public._new_voucher_code()
returns text language plpgsql volatile set search_path = public as $$
declare c text;
begin
  loop
    c := 'BOOK-' || public._random_code(4) || '-' || public._random_code(4);
    exit when not exists (select 1 from public.vouchers where code = c);
  end loop;
  return c;
end $$;

-- Accepts "book-abcd-efgh", "BOOKABCDEFGH", "abcd efgh" … and returns BOOK-ABCD-EFGH (or null).
create or replace function public._normalize_voucher_code(p_code text)
returns text language sql immutable set search_path = public as $$
  select case
    when s ~ '^BOOK[A-Z0-9]{8}$' then 'BOOK-' || substr(s, 5, 4) || '-' || substr(s, 9, 4)
    when s ~ '^[A-Z0-9]{8}$'     then 'BOOK-' || substr(s, 1, 4) || '-' || substr(s, 5, 4)
    else null
  end
  from (select upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')) as s) x;
$$;

-- Adds p_months of Premium on top of whatever voucher time the user still has.
create or replace function public._grant_voucher_premium(p_user uuid, p_months int)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare new_end timestamptz;
begin
  insert into public.subscriptions as s (user_id, plan, status, provider, provider_ref, current_period_end)
  values (p_user, 'voucher', 'active', 'voucher', p_user::text, now() + make_interval(months => p_months))
  on conflict (provider, provider_ref) do update
    set status = 'active',
        current_period_end = greatest(now(), coalesce(s.current_period_end, now())) + make_interval(months => p_months),
        cancel_at_period_end = false
  returning current_period_end into new_end;
  return new_end;
end $$;

-- ─── learner: create an order (called by the server with the service role) ────
-- Prices live in the server's environment, so the amount is passed in by the API route and the
-- browser cannot choose its own price. An open order for the same plan and amount is reused.
create or replace function public.create_voucher_order(p_user uuid, p_email text, p_plan text, p_months int, p_amount int)
returns public.voucher_orders language plpgsql security definer set search_path = public as $$
declare o public.voucher_orders; c text;
begin
  select * into o from public.voucher_orders
   where user_id = p_user and status = 'pending' and created_at > now() - interval '3 days'
   order by created_at desc limit 1;
  if found then
    if o.plan = p_plan and o.amount_uzs = p_amount then return o; end if;
    update public.voucher_orders set status = 'cancelled', decided_at = now() where id = o.id;
  end if;

  if (select count(*) from public.voucher_orders where user_id = p_user and created_at > now() - interval '1 day') >= 10 then
    raise exception 'too_many_orders';
  end if;

  loop
    c := 'BK-' || public._random_code(6);
    exit when not exists (select 1 from public.voucher_orders where code = c);
  end loop;

  insert into public.voucher_orders (code, user_id, email, plan, months, amount_uzs)
  values (c, p_user, p_email, p_plan, p_months, p_amount)
  returning * into o;
  return o;
end $$;

create or replace function public.cancel_my_voucher_order(p_id uuid)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  update public.voucher_orders set status = 'cancelled', decided_at = now()
   where id = p_id and user_id = auth.uid() and status = 'pending';
  return found;
end $$;

-- ─── learner: redeem a code ─────────────────────────────────────────────────
-- Returns { ok, error?, months?, premium_until? }. Errors: auth, rate_limited, invalid, not_found,
-- used, already_yours, expired, revoked.
create or replace function public.redeem_voucher(p_code text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  v public.vouchers;
  c text;
  until timestamptz;
begin
  if uid is null then return jsonb_build_object('ok', false, 'error', 'auth'); end if;

  if (select count(*) from public.voucher_attempts where user_id = uid and created_at > now() - interval '1 hour') >= 10 then
    return jsonb_build_object('ok', false, 'error', 'rate_limited');
  end if;

  c := public._normalize_voucher_code(p_code);
  if c is null then
    insert into public.voucher_attempts (user_id) values (uid);
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;

  select * into v from public.vouchers where code = c for update;
  if not found then
    insert into public.voucher_attempts (user_id) values (uid);
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  if v.redeemed_at is not null then
    return jsonb_build_object('ok', false, 'error', case when v.redeemed_by = uid then 'already_yours' else 'used' end);
  end if;
  if v.revoked_at is not null then return jsonb_build_object('ok', false, 'error', 'revoked'); end if;
  if v.expires_at <= now() then return jsonb_build_object('ok', false, 'error', 'expired'); end if;

  update public.vouchers
     set redeemed_by = uid, redeemed_email = auth.jwt() ->> 'email', redeemed_at = now()
   where id = v.id;
  until := public._grant_voucher_premium(uid, v.months);
  return jsonb_build_object('ok', true, 'months', v.months, 'premium_until', until);
end $$;

-- ─── admin ──────────────────────────────────────────────────────────────────
create or replace function public.admin_approve_order(p_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare o public.voucher_orders; v public.vouchers; until timestamptz;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  select * into o from public.voucher_orders where id = p_id for update;
  if not found then raise exception 'order_not_found'; end if;
  if o.status = 'approved' then raise exception 'already_approved'; end if;

  insert into public.vouchers (code, months, order_id, note, created_by, redeemed_by, redeemed_email, redeemed_at)
  values (public._new_voucher_code(), o.months, o.id, 'Buyurtma ' || o.code, auth.uid(), o.user_id, o.email, now())
  returning * into v;

  until := public._grant_voucher_premium(o.user_id, o.months);

  update public.voucher_orders
     set status = 'approved', voucher_id = v.id, decided_by = auth.uid(), decided_at = now()
   where id = o.id;

  return jsonb_build_object('voucher_code', v.code, 'premium_until', until, 'email', o.email, 'months', o.months);
end $$;

create or replace function public.admin_reject_order(p_id uuid, p_note text default null)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  update public.voucher_orders
     set status = 'rejected', admin_note = nullif(trim(p_note), ''), decided_by = auth.uid(), decided_at = now()
   where id = p_id and status = 'pending';
  return found;
end $$;

create or replace function public.admin_create_vouchers(p_months int, p_count int default 1, p_note text default null, p_valid_days int default 7)
returns setof public.vouchers language plpgsql security definer set search_path = public as $$
declare i int; v public.vouchers;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if p_months not between 1 and 36 then raise exception 'bad_months'; end if;
  if p_count not between 1 and 100 then raise exception 'bad_count'; end if;
  if p_valid_days not between 1 and 365 then raise exception 'bad_valid_days'; end if;
  for i in 1..p_count loop
    insert into public.vouchers (code, months, note, created_by, expires_at)
    values (public._new_voucher_code(), p_months, nullif(trim(p_note), ''), auth.uid(), now() + make_interval(days => p_valid_days))
    returning * into v;
    return next v;
  end loop;
end $$;

create or replace function public.admin_revoke_voucher(p_id uuid)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  update public.vouchers set revoked_at = now() where id = p_id and redeemed_at is null and revoked_at is null;
  return found;
end $$;

-- ─── grants ─────────────────────────────────────────────────────────────────
revoke all on function public._random_code(int), public._new_voucher_code(), public._normalize_voucher_code(text),
  public._grant_voucher_premium(uuid, int), public.create_voucher_order(uuid, text, text, int, int) from public, anon, authenticated;
grant execute on function public.create_voucher_order(uuid, text, text, int, int) to service_role;

revoke all on function public.cancel_my_voucher_order(uuid), public.redeem_voucher(text), public.admin_approve_order(uuid),
  public.admin_reject_order(uuid, text), public.admin_create_vouchers(int, int, text, int), public.admin_revoke_voucher(uuid) from public, anon;
grant execute on function public.cancel_my_voucher_order(uuid), public.redeem_voucher(text), public.admin_approve_order(uuid),
  public.admin_reject_order(uuid, text), public.admin_create_vouchers(int, int, text, int), public.admin_revoke_voucher(uuid) to authenticated;

-- ─── analytics: allow the new events ────────────────────────────────────────
alter table public.events drop constraint if exists events_name_check;
alter table public.events add constraint events_name_check check (name in (
  'summary_view', 'session_start', 'summary_complete', 'practice_complete',
  'mode_change', 'ai_explain', 'premium_view', 'premium_interest', 'sign_in', 'waitlist_join',
  'review_submit',
  'content_report', 'download', 'reminder_set', 'purchase_start', 'purchase_complete', 'app_open', 'share',
  'voucher_order', 'voucher_redeem'
));
