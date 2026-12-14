-- ============================================================================
-- Kelime Duellosu - weekly leaderboard, streak shield and gold wallet
--
-- 100% ASCII: safe to paste into Supabase SQL Editor without mojibake.
-- Safe to run more than once. Existing game data is not deleted.
--
-- 1) wallets + coin_ledger (service_role only)
-- 2) weekly_settlements + weekly_awards + weekly views
-- 3) daily_results.shield_used
-- 4) RPCs: ensure_wallet, credit_wallet, buy_streak_shield,
--          consume_streak_shield, settle_week_istanbul
-- 5) finish_match / append_daily_guess now pay gold and use shields
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 0) Helpers
-- ---------------------------------------------------------------------------
create or replace function public.week_start_istanbul(p_at timestamptz default now())
returns date
language sql
stable
as $$
  select (date_trunc('week', p_at at time zone 'Europe/Istanbul'))::date;
$$;

-- ---------------------------------------------------------------------------
-- 1) Wallet and ledger
-- ---------------------------------------------------------------------------
create table if not exists public.wallets (
  user_id uuid primary key references auth.users(id) on delete cascade,
  gold int not null default 0 check (gold >= 0),
  shields int not null default 0 check (shields >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.coin_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  gold_delta int not null default 0,
  shield_delta int not null default 0,
  reason text not null,
  ref text not null unique,
  created_at timestamptz not null default now()
);

create index if not exists coin_ledger_user_created_idx
  on public.coin_ledger (user_id, created_at desc);

drop trigger if exists wallets_set_updated_at on public.wallets;
create trigger wallets_set_updated_at
  before update on public.wallets
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 2) Weekly settlement archive
-- ---------------------------------------------------------------------------
create table if not exists public.weekly_settlements (
  week_start date not null,
  mode text not null check (mode in ('duel', 'daily')),
  settled_at timestamptz not null default now(),
  primary key (week_start, mode)
);

create table if not exists public.weekly_awards (
  id uuid primary key default gen_random_uuid(),
  week_start date not null,
  mode text not null check (mode in ('duel', 'daily')),
  rank int not null check (rank between 1 and 3),
  user_id uuid references auth.users(id) on delete set null,
  display_name text not null,
  games int not null,
  wins int not null,
  win_rate numeric(5, 1) not null,
  gold_reward int not null default 0,
  shield_reward int not null default 0,
  created_at timestamptz not null default now(),
  unique (week_start, mode, rank)
);

create table if not exists public.app_settings (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);

insert into public.app_settings (key, value)
values ('rewards_start_week', to_char(public.week_start_istanbul(), 'YYYY-MM-DD'))
on conflict (key) do nothing;

alter table public.daily_results
  add column if not exists shield_used boolean not null default false;

-- ---------------------------------------------------------------------------
-- 3) Wallet RPCs (service_role only)
-- ---------------------------------------------------------------------------
create or replace function public.ensure_wallet(p_user_id uuid)
returns table (gold int, shields int)
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.wallets (user_id)
  values (p_user_id)
  on conflict (user_id) do nothing;

  return query
    select w.gold, w.shields
    from public.wallets w
    where w.user_id = p_user_id;
end;
$$;

create or replace function public.credit_wallet(
  p_user_id uuid,
  p_gold int,
  p_shields int,
  p_reason text,
  p_ref text
)
returns table (gold int, shields int, applied boolean)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_rows int := 0;
  v_gold int := 0;
  v_shields int := 0;
begin
  -- A deleted account must not break a weekly settlement.
  if not exists (select 1 from auth.users u where u.id = p_user_id) then
    return query select 0, 0, false;
    return;
  end if;

  if p_gold = 0 and p_shields = 0 then
    return query
      select w.gold, w.shields, false
      from public.wallets w
      where w.user_id = p_user_id;
    return;
  end if;

  insert into public.coin_ledger (user_id, gold_delta, shield_delta, reason, ref)
  values (p_user_id, p_gold, p_shields, p_reason, p_ref)
  on conflict (ref) do nothing;
  get diagnostics v_rows = row_count;

  if v_rows > 0 then
    insert into public.wallets (user_id)
    values (p_user_id)
    on conflict (user_id) do nothing;

    update public.wallets w
    set gold = greatest(0, w.gold + p_gold),
        shields = greatest(0, w.shields + p_shields),
        updated_at = now()
    where w.user_id = p_user_id;
  end if;

  select w.gold, w.shields
  into v_gold, v_shields
  from public.wallets w
  where w.user_id = p_user_id;

  return query select coalesce(v_gold, 0), coalesce(v_shields, 0), (v_rows > 0);
end;
$$;

create or replace function public.buy_streak_shield(p_user_id uuid, p_cost int default 120)
returns table (gold int, shields int)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_gold int := 0;
  v_shields int := 0;
  v_rows int := 0;
begin
  if p_cost <= 0 then
    raise exception 'INVALID_COST';
  end if;

  insert into public.wallets (user_id)
  values (p_user_id)
  on conflict (user_id) do nothing;

  update public.wallets w
  set gold = w.gold - p_cost,
      shields = w.shields + 1,
      updated_at = now()
  where w.user_id = p_user_id
    and w.gold >= p_cost
  returning w.gold, w.shields into v_gold, v_shields;
  get diagnostics v_rows = row_count;

  if v_rows = 0 then
    raise exception 'INSUFFICIENT_GOLD';
  end if;

  insert into public.coin_ledger (user_id, gold_delta, shield_delta, reason, ref)
  values (p_user_id, -p_cost, 1, 'shop:streak_shield', 'shop:shield:' || gen_random_uuid()::text);

  return query select v_gold, v_shields;
end;
$$;

create or replace function public.consume_streak_shield(p_user_id uuid, p_day date)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rows int := 0;
  v_ref text;
begin
  v_ref := 'daily-shield:' || p_user_id::text || ':' || p_day::text;

  if exists (select 1 from public.coin_ledger l where l.ref = v_ref) then
    return false;
  end if;

  update public.wallets w
  set shields = w.shields - 1,
      updated_at = now()
  where w.user_id = p_user_id
    and w.shields > 0;
  get diagnostics v_rows = row_count;

  if v_rows = 0 then
    return false;
  end if;

  update public.daily_results d
  set shield_used = true,
      updated_at = now()
  where d.user_id = p_user_id
    and d.day = p_day;

  insert into public.coin_ledger (user_id, gold_delta, shield_delta, reason, ref)
  values (p_user_id, 0, -1, 'daily:shield_used', v_ref);

  return true;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4) New account -> profile + welcome wallet
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(
      nullif(left(trim(new.raw_user_meta_data ->> 'username'), 32), ''),
      nullif(left(trim(new.raw_user_meta_data ->> 'full_name'), 32), ''),
      nullif(left(split_part(coalesce(new.email, ''), '@', 1), 32), ''),
      'Oyuncu'
    )
  )
  on conflict (id) do nothing;

  perform public.credit_wallet(
    new.id,
    50,
    0,
    'welcome',
    'welcome:' || new.id::text
  );

  return new;
end;
$$;

-- Existing accounts get an empty wallet (welcome bonus is only for new accounts).
insert into public.wallets (user_id)
select p.id
from public.profiles p
on conflict (user_id) do nothing;

-- ---------------------------------------------------------------------------
-- 5) Weekly settlement
-- ---------------------------------------------------------------------------
create or replace function public.settle_week_istanbul(p_week_start date default null)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_week date;
  v_start_week date;
  v_last_week date;
  v_mode text;
  v_modes text[] := array['daily', 'duel'];
  v_rank int;
  v_gold int;
  v_shields int;
  v_rows int;
  v_settled int := 0;
  r record;
begin
  perform pg_advisory_xact_lock(hashtext('weekly_settle')::bigint);

  select s.value::date
  into v_start_week
  from public.app_settings s
  where s.key = 'rewards_start_week';

  if v_start_week is null then
    v_start_week := public.week_start_istanbul();
  end if;

  v_last_week := public.week_start_istanbul() - 7;
  v_week := coalesce(p_week_start, v_start_week);

  -- Never settle the current or a future week, and never before launch.
  if v_week < v_start_week or v_week > v_last_week then
    return 0;
  end if;

  while v_week <= v_last_week loop
    foreach v_mode in array v_modes loop
    if exists (
      select 1
      from public.weekly_settlements s
      where s.week_start = v_week and s.mode = v_mode
    ) then
      continue;
    end if;

    v_rank := 0;

    if v_mode = 'daily' then
      for r in
        select q.user_id, q.display_name, q.games, q.wins
        from (
          select
            p.id as user_id,
            p.display_name,
            count(d.id)::int as games,
            count(d.id) filter (where d.won)::int as wins
          from public.profiles p
          join public.daily_results d on d.user_id = p.id
          where p.is_public
            and d.day >= v_week
            and d.day < v_week + 7
          group by p.id, p.display_name
          having count(d.id) >= 3
        ) q
        order by
          q.wins desc,
          (q.wins::numeric / greatest(q.games, 1)) desc,
          q.games desc,
          q.display_name asc
        limit 3
      loop
        v_rank := v_rank + 1;
        v_gold := case v_rank when 1 then 100 when 2 then 60 else 30 end;
        v_shields := case v_rank when 1 then 3 when 2 then 2 else 1 end;

        insert into public.weekly_awards (
          week_start, mode, rank, user_id, display_name,
          games, wins, win_rate, gold_reward, shield_reward
        )
        values (
          v_week, v_mode, v_rank, r.user_id, r.display_name,
          r.games, r.wins,
          round(100.0 * r.wins / greatest(r.games, 1), 1),
          v_gold, v_shields
        )
        on conflict (week_start, mode, rank) do nothing;
        get diagnostics v_rows = row_count;

        if v_rows > 0 then
          perform public.credit_wallet(
            r.user_id,
            v_gold,
            v_shields,
            'weekly:' || v_mode,
            'weekly:' || v_mode || ':' || v_week::text || ':' || v_rank::text
          );
        end if;
      end loop;
    else
      for r in
        select q.user_id, q.display_name, q.games, q.wins
        from (
          select
            p.id as user_id,
            p.display_name,
            count(m.id)::int as games,
            count(m.id) filter (
              where (m.winner = '1' and m.player1_id = p.id::text)
                 or (m.winner = '2' and m.player2_id = p.id::text)
            )::int as wins
          from public.profiles p
          join public.matches m
            on m.player1_id = p.id::text or m.player2_id = p.id::text
          where p.is_public
            and m.finished_at >= (v_week::timestamp at time zone 'Europe/Istanbul')
            and m.finished_at < ((v_week + 7)::timestamp at time zone 'Europe/Istanbul')
          group by p.id, p.display_name
          having count(m.id) >= 2
        ) q
        order by
          q.wins desc,
          (q.wins::numeric / greatest(q.games, 1)) desc,
          q.games desc,
          q.display_name asc
        limit 3
      loop
        v_rank := v_rank + 1;
        v_gold := case v_rank when 1 then 100 when 2 then 60 else 30 end;
        v_shields := 0;

        insert into public.weekly_awards (
          week_start, mode, rank, user_id, display_name,
          games, wins, win_rate, gold_reward, shield_reward
        )
        values (
          v_week, v_mode, v_rank, r.user_id, r.display_name,
          r.games, r.wins,
          round(100.0 * r.wins / greatest(r.games, 1), 1),
          v_gold, v_shields
        )
        on conflict (week_start, mode, rank) do nothing;
        get diagnostics v_rows = row_count;

        if v_rows > 0 then
          perform public.credit_wallet(
            r.user_id,
            v_gold,
            v_shields,
            'weekly:' || v_mode,
            'weekly:' || v_mode || ':' || v_week::text || ':' || v_rank::text
          );
        end if;
      end loop;
    end if;

    insert into public.weekly_settlements (week_start, mode)
    values (v_week, v_mode)
    on conflict (week_start, mode) do nothing;

    v_settled := v_settled + 1;
    end loop;

    v_week := v_week + 7;
  end loop;

  return v_settled;
end;
$$;

-- ---------------------------------------------------------------------------
-- 6) Duel result -> gold
-- ---------------------------------------------------------------------------
create or replace function public.finish_match(p_room_id uuid, p_winner text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.rooms%rowtype;
  v_match_no int;
  v_p1 int;
  v_p2 int;
  v_user1 uuid;
  v_user2 uuid;
  v_gold int;
begin
  select * into v_room
  from public.rooms
  where id = p_room_id
  for update;

  if not found or v_room.status = 'finished' then
    return;
  end if;

  v_match_no := v_room.match_no + 1;

  select count(*) into v_p1
  from public.guesses
  where room_id = p_room_id and player_num = 1;

  select count(*) into v_p2
  from public.guesses
  where room_id = p_room_id and player_num = 2;

  update public.rooms
  set status = 'finished',
      winner = p_winner,
      match_no = v_match_no,
      turn_deadline = null,
      last_move_at = now(),
      updated_at = now()
  where id = p_room_id;

  insert into public.matches (
    room_id, match_no, player1_id, player2_id, player1_name, player2_name,
    winner, p1_guesses, p2_guesses, duration_seconds
  )
  values (
    p_room_id, v_match_no, v_room.player1_id, v_room.player2_id,
    v_room.player1_name, v_room.player2_name, p_winner, v_p1, v_p2,
    greatest(0, extract(epoch from (now() - v_room.created_at))::int)
  )
  on conflict (room_id, match_no) do nothing;

  begin
    v_user1 := v_room.player1_id::uuid;
  exception when others then
    v_user1 := null;
  end;

  begin
    v_user2 := v_room.player2_id::uuid;
  exception when others then
    v_user2 := null;
  end;

  if v_user1 is not null then
    v_gold := case
      when p_winner = '1' then 30
      when p_winner = 'draw' then 12
      else 6
    end;

    perform public.credit_wallet(
      v_user1,
      v_gold,
      0,
      'duel:result',
      'match:' || p_room_id::text || ':' || v_match_no::text || ':' || v_user1::text
    );
  end if;

  if v_user2 is not null then
    v_gold := case
      when p_winner = '2' then 30
      when p_winner = 'draw' then 12
      else 6
    end;

    perform public.credit_wallet(
      v_user2,
      v_gold,
      0,
      'duel:result',
      'match:' || p_room_id::text || ':' || v_match_no::text || ':' || v_user2::text
    );
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- 7) Daily guess -> gold, and shield on the final loss
-- ---------------------------------------------------------------------------
drop function if exists public.append_daily_guess(text, uuid, date, text, text, text, boolean);

create or replace function public.append_daily_guess(
  p_player_key text,
  p_user_id uuid,
  p_day date,
  p_target text,
  p_guess text,
  p_result text,
  p_won boolean
)
returns table (
  attempts int,
  won boolean,
  finished boolean,
  target text,
  shield_used boolean,
  gold_earned int,
  gold int,
  shields int
)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_row public.daily_results%rowtype;
  v_attempts int;
  v_finished boolean;
  v_shield_used boolean := false;
  v_gold_earned int := 0;
  v_gold int := 0;
  v_shields int := 0;
begin
  insert into public.daily_results (player_key, user_id, day, target, guesses, won, attempts)
  values (p_player_key, p_user_id, p_day, p_target, '[]'::jsonb, false, 0)
  on conflict (player_key, day) do nothing;

  select *
  into v_row
  from public.daily_results d
  where d.player_key = p_player_key and d.day = p_day
  for update;

  if v_row.target <> p_target then
    raise exception 'DAILY_TARGET_MISMATCH';
  end if;

  if v_row.attempts >= 6 or v_row.won then
    raise exception 'DAILY_DONE';
  end if;

  v_attempts := v_row.attempts + 1;
  v_finished := p_won or v_attempts >= 6;
  v_shield_used := v_row.shield_used;

  update public.daily_results d
  set guesses = coalesce(d.guesses, '[]'::jsonb)
        || jsonb_build_array(jsonb_build_object('guess', p_guess, 'result', p_result)),
      attempts = v_attempts,
      won = p_won,
      updated_at = now()
  where d.id = v_row.id;

  if p_user_id is not null then
    if p_won then
      v_gold_earned := 15;
      perform public.credit_wallet(
        p_user_id,
        v_gold_earned,
        0,
        'daily:win',
        'daily-win:' || p_user_id::text || ':' || p_day::text
      );
    elsif v_finished then
      v_gold_earned := 3;
      perform public.credit_wallet(
        p_user_id,
        v_gold_earned,
        0,
        'daily:loss',
        'daily-loss:' || p_user_id::text || ':' || p_day::text
      );

      if not v_shield_used then
        v_shield_used := public.consume_streak_shield(p_user_id, p_day);
      end if;
    end if;

    select w.gold, w.shields
    into v_gold, v_shields
    from public.wallets w
    where w.user_id = p_user_id;
  end if;

  return query
    select
      v_attempts,
      p_won,
      v_finished,
      p_target,
      v_shield_used,
      v_gold_earned,
      coalesce(v_gold, 0),
      coalesce(v_shields, 0);
end;
$$;

-- ---------------------------------------------------------------------------
-- 8) Weekly leaderboard views
-- ---------------------------------------------------------------------------
drop view if exists public.leaderboard_duel_weekly;
drop view if exists public.leaderboard_daily_weekly;
drop view if exists public.weekly_champions;

create view public.leaderboard_duel_weekly as
with bounds as (
  select public.week_start_istanbul() as week_start
),
agg as (
  select
    p.id,
    p.display_name,
    p.avatar_url,
    count(m.id)::int as games,
    count(m.id) filter (
      where (m.winner = '1' and m.player1_id = p.id::text)
         or (m.winner = '2' and m.player2_id = p.id::text)
    )::int as wins,
    count(m.id) filter (where m.winner = 'draw')::int as draws,
    max(m.finished_at) as last_match_at
  from public.profiles p
  cross join bounds b
  left join public.matches m
    on (m.player1_id = p.id::text or m.player2_id = p.id::text)
   and m.finished_at >= (b.week_start::timestamp at time zone 'Europe/Istanbul')
   and m.finished_at < ((b.week_start + 7)::timestamp at time zone 'Europe/Istanbul')
  where p.is_public
  group by p.id, p.display_name, p.avatar_url
  having count(m.id) > 0
)
select
  id,
  display_name,
  avatar_url,
  games,
  wins,
  draws,
  greatest(games - wins - draws, 0) as losses,
  case when games = 0 then 0 else round(100.0 * wins / games, 1) end as win_rate,
  last_match_at
from agg;

create view public.leaderboard_daily_weekly as
with bounds as (
  select public.week_start_istanbul() as week_start
),
agg as (
  select
    p.id,
    p.display_name,
    p.avatar_url,
    count(d.id)::int as games,
    count(d.id) filter (where d.won)::int as wins,
    max(d.day) as last_day
  from public.profiles p
  cross join bounds b
  join public.daily_results d
    on d.user_id = p.id
   and d.day >= b.week_start
   and d.day < b.week_start + 7
  where p.is_public
  group by p.id, p.display_name, p.avatar_url
  having count(d.id) > 0
)
select
  id,
  display_name,
  avatar_url,
  games,
  wins,
  greatest(games - wins, 0) as losses,
  case when games = 0 then 0 else round(100.0 * wins / games, 1) end as win_rate,
  last_day
from agg;

create view public.weekly_champions as
select
  a.week_start,
  a.mode,
  a.rank,
  a.user_id,
  a.display_name,
  a.games,
  a.wins,
  a.win_rate,
  a.gold_reward,
  a.shield_reward,
  a.created_at
from public.weekly_awards a
order by a.week_start desc, a.mode asc, a.rank asc;

-- ---------------------------------------------------------------------------
-- 9) RLS and privileges
-- ---------------------------------------------------------------------------
alter table public.wallets enable row level security;
alter table public.coin_ledger enable row level security;
alter table public.weekly_settlements enable row level security;
alter table public.weekly_awards enable row level security;
alter table public.app_settings enable row level security;

revoke all on public.wallets from anon, authenticated;
revoke all on public.coin_ledger from anon, authenticated;
revoke all on public.weekly_settlements from anon, authenticated;
revoke all on public.weekly_awards from anon, authenticated;
revoke all on public.app_settings from anon, authenticated;

grant all on public.wallets to service_role;
grant all on public.coin_ledger to service_role;
grant all on public.weekly_settlements to service_role;
grant all on public.weekly_awards to service_role;
grant all on public.app_settings to service_role;

revoke all on public.leaderboard_duel_weekly from anon, authenticated;
revoke all on public.leaderboard_daily_weekly from anon, authenticated;
revoke all on public.weekly_champions from anon, authenticated;
grant select on public.leaderboard_duel_weekly to anon, authenticated;
grant select on public.leaderboard_daily_weekly to anon, authenticated;
grant select on public.weekly_champions to anon, authenticated;

revoke all on function public.week_start_istanbul(timestamptz) from public, anon, authenticated;
revoke all on function public.ensure_wallet(uuid) from public, anon, authenticated;
revoke all on function public.credit_wallet(uuid, int, int, text, text) from public, anon, authenticated;
revoke all on function public.buy_streak_shield(uuid, int) from public, anon, authenticated;
revoke all on function public.consume_streak_shield(uuid, date) from public, anon, authenticated;
revoke all on function public.settle_week_istanbul(date) from public, anon, authenticated;
revoke all on function public.finish_match(uuid, text) from public, anon, authenticated;
revoke all on function public.append_daily_guess(text, uuid, date, text, text, text, boolean) from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;

grant execute on function public.week_start_istanbul(timestamptz) to service_role;
grant execute on function public.ensure_wallet(uuid) to service_role;
grant execute on function public.credit_wallet(uuid, int, int, text, text) to service_role;
grant execute on function public.buy_streak_shield(uuid, int) to service_role;
grant execute on function public.consume_streak_shield(uuid, date) to service_role;
grant execute on function public.settle_week_istanbul(date) to service_role;
grant execute on function public.finish_match(uuid, text) to service_role;
grant execute on function public.append_daily_guess(text, uuid, date, text, text, text, boolean) to service_role;

-- ---------------------------------------------------------------------------
-- 10) Reload PostgREST schema cache
-- ---------------------------------------------------------------------------
notify pgrst, 'reload schema';
