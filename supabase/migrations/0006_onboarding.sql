-- ════════════════════════════════════════════════════════════════════════
-- 0006 · First-sign-in onboarding: name, birthday, English level, interests.
-- The app asks these once after the first Google sign-in (/welcome) and stores them on the
-- learner's own profile. Safe to re-run.
-- ════════════════════════════════════════════════════════════════════════

alter table public.profiles add column if not exists birth_date    date;
alter table public.profiles add column if not exists english_level text;
alter table public.profiles add column if not exists interests     text[] not null default '{}';
alter table public.profiles add column if not exists onboarded_at  timestamptz;

do $$ begin
  alter table public.profiles add constraint profiles_english_level_check
    check (english_level is null or english_level in ('beginner', 'elementary', 'intermediate', 'upper-intermediate', 'advanced'));
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.profiles add constraint profiles_birth_date_check
    check (birth_date is null or (birth_date >= date '1920-01-01' and birth_date <= current_date));
exception when duplicate_object then null; end $$;

-- Existing learners have already used the app: don't send them through the welcome screens.
update public.profiles set onboarded_at = created_at where onboarded_at is null and created_at < now() - interval '1 minute';

-- Learners may edit these on their own row (the "profiles: update own" policy already limits the row).
grant update (birth_date, english_level, interests, onboarded_at) on public.profiles to authenticated;
