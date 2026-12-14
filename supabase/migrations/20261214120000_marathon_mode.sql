-- ============================================================================
-- Kelime Duellosu - Marathon mode (timed single-player run)
--
-- 100% ASCII. Safe to run more than once. Existing data is not deleted.
-- ============================================================================

-- 1) Marathon runs table (service_role only)
create table if not exists public.marathon_runs (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  stages_passed int not null default 0 check (stages_passed >= 0),
  gold_earned int not null default 0 check (gold_earned >= 0),
  rewarded boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, run_id)
);

create index if not exists marathon_runs_user_day_idx
  on public.marathon_runs (user_id, day desc);
create index if not exists marathon_runs_day_idx
  on public.marathon_runs (day desc);
create index if not exists marathon_runs_best_idx
  on public.marathon_runs (user_id, stages_passed desc, created_at desc);

alter table public.marathon_runs enable row level security;
revoke all on public.marathon_runs from anon, authenticated;
grant all on public.marathon_runs to service_role;

-- 2) Submit marathon run (idempotent). Awards gold only for first 15 rewarded runs per Istanbul day.
--    Stage reward: 1-3 => 3 gold, 4-15 => 5 gold. Max 15 stages counted per run.
create or replace function public.submit_marathon_run(
  p_user_id uuid,
  p_run_id uuid,
  p_stages_passed int
)
returns table (
  stages_passed int,
  gold_earned int,
  rewarded boolean,
  rewarded_runs_today int,
  total_gold int,
  total_shields int
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_day date;
  v_stages int;
  v_gold int := 0;
  v_rewarded boolean := false;
  v_rewarded_runs_today int := 0;
  v_existing public.marathon_runs%rowtype;
  v_inserted public.marathon_runs%rowtype;
  v_wallet public.wallets%rowtype;
  v_i int;
begin
  if p_user_id is null then
    raise exception 'AUTH_REQUIRED';
  end if;
  if p_run_id is null then
    raise exception 'INVALID_RUN';
  end if;

  v_day := (now() at time zone 'Europe/Istanbul')::date;
  v_stages := greatest(0, least(coalesce(p_stages_passed, 0), 15));

  select * into v_existing
  from public.marathon_runs
  where user_id = p_user_id and run_id = p_run_id
  limit 1;

  if found then
    perform public.ensure_wallet(p_user_id);
    select * into v_wallet from public.wallets where user_id = p_user_id;
    select count(*)::int into v_rewarded_runs_today
    from public.marathon_runs
    where user_id = p_user_id and day = v_day and rewarded = true;

    return query select
      v_existing.stages_passed,
      v_existing.gold_earned,
      v_existing.rewarded,
      v_rewarded_runs_today,
      coalesce(v_wallet.gold, 0),
      coalesce(v_wallet.shields, 0);
    return;
  end if;

  for v_i in 1..v_stages loop
    if v_i <= 3 then
      v_gold := v_gold + 3;
    else
      v_gold := v_gold + 5;
    end if;
  end loop;

  select count(*)::int into v_rewarded_runs_today
  from public.marathon_runs
  where user_id = p_user_id and day = v_day and rewarded = true;

  if v_rewarded_runs_today >= 15 then
    v_gold := 0;
    v_rewarded := false;
  elsif v_gold > 0 then
    v_rewarded := true;
  else
    v_rewarded := false;
  end if;

  insert into public.marathon_runs (run_id, user_id, day, stages_passed, gold_earned, rewarded)
  values (p_run_id, p_user_id, v_day, v_stages, v_gold, v_rewarded)
  on conflict (user_id, run_id) do nothing
  returning * into v_inserted;

  if not found then
    select * into v_existing
    from public.marathon_runs
    where user_id = p_user_id and run_id = p_run_id
    limit 1;

    perform public.ensure_wallet(p_user_id);
    select * into v_wallet from public.wallets where user_id = p_user_id;
    select count(*)::int into v_rewarded_runs_today
    from public.marathon_runs
    where user_id = p_user_id and day = v_day and rewarded = true;

    return query select
      v_existing.stages_passed,
      v_existing.gold_earned,
      v_existing.rewarded,
      v_rewarded_runs_today,
      coalesce(v_wallet.gold, 0),
      coalesce(v_wallet.shields, 0);
    return;
  end if;

  perform public.ensure_wallet(p_user_id);

  if v_gold > 0 then
    perform public.credit_wallet(
      p_user_id,
      v_gold,
      0,
      'marathon:run',
      'marathon:' || p_user_id::text || ':' || p_run_id::text
    );
  end if;

  select * into v_wallet from public.wallets where user_id = p_user_id;
  select count(*)::int into v_rewarded_runs_today
  from public.marathon_runs
  where user_id = p_user_id and day = v_day and rewarded = true;

  return query select
    v_inserted.stages_passed,
    v_inserted.gold_earned,
    v_inserted.rewarded,
    v_rewarded_runs_today,
    coalesce(v_wallet.gold, 0),
    coalesce(v_wallet.shields, 0);
end;
$$;

-- 3) Leaderboard views
create or replace view public.leaderboard_marathon as
with agg as (
  select
    r.user_id as id,
    count(*)::int as runs,
    max(r.stages_passed)::int as best_stage,
    sum(r.stages_passed)::int as total_stages,
    coalesce(sum(r.gold_earned), 0)::int as total_gold,
    max(r.created_at) as last_played_at
  from public.marathon_runs r
  group by r.user_id
)
select
  p.id,
  p.display_name,
  p.avatar_url,
  a.runs,
  a.best_stage,
  a.total_stages,
  a.total_gold,
  a.last_played_at
from agg a
join public.profiles p on p.id = a.id
where p.is_public;

create or replace view public.leaderboard_marathon_weekly as
with bounds as (
  select public.week_start_istanbul() as week_start
),
agg as (
  select
    r.user_id as id,
    count(*)::int as runs,
    max(r.stages_passed)::int as best_stage,
    sum(r.stages_passed)::int as total_stages,
    coalesce(sum(r.gold_earned), 0)::int as total_gold,
    max(r.created_at) as last_played_at
  from public.marathon_runs r
  cross join bounds b
  where r.day >= b.week_start
    and r.day < b.week_start + 7
  group by r.user_id
)
select
  p.id,
  p.display_name,
  p.avatar_url,
  a.runs,
  a.best_stage,
  a.total_stages,
  a.total_gold,
  a.last_played_at
from agg a
join public.profiles p on p.id = a.id
where p.is_public;

-- 4) RLS/privileges
revoke all on public.leaderboard_marathon from anon, authenticated;
revoke all on public.leaderboard_marathon_weekly from anon, authenticated;
grant select on public.leaderboard_marathon to anon, authenticated;
grant select on public.leaderboard_marathon_weekly to anon, authenticated;
grant select on public.leaderboard_marathon to service_role;
grant select on public.leaderboard_marathon_weekly to service_role;

revoke all on function public.submit_marathon_run(uuid, uuid, int) from public, anon, authenticated;
grant execute on function public.submit_marathon_run(uuid, uuid, int) to service_role;

notify pgrst, 'reload schema';
