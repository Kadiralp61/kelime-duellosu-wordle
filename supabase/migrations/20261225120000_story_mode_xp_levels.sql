-- ============================================================================
-- Kelime Duellosu - Story mode + global XP / levels / avatar progression
--
-- 100% ASCII. Safe to run more than once. Existing data is preserved.
--
-- Adds:
-- 1) profiles.xp/level/story_stage/story_stars/trophies
-- 2) profile_xp_ledger (idempotent XP grants)
-- 3) award_profile_xp(...) RPC
-- 4) submit_story_result(...) RPC (story progress + rewards)
-- 5) append_daily_guess(...) returns XP fields (+50 XP on first daily finish)
-- 6) submit_marathon_run(...) grants +15 XP per passed stage (idempotent)
-- 7) finish_match(...) grants duel XP (winner 60 total, loser/draw 20)
-- 8) leaderboard views expose level/xp for avatar frames
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1) Profile progression columns
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column if not exists xp integer not null default 0 check (xp >= 0),
  add column if not exists level integer not null default 1 check (level >= 1),
  add column if not exists story_stage integer not null default 1 check (story_stage >= 1 and story_stage <= 50),
  add column if not exists story_stars jsonb not null default '{}'::jsonb,
  add column if not exists trophies text[] not null default '{}'::text[];

comment on column public.profiles.xp is 'Global XP across modes.';
comment on column public.profiles.level is 'Cached level derived from xp.';
comment on column public.profiles.story_stage is 'Highest unlocked story stage (1-50).';
comment on column public.profiles.story_stars is 'JSON map: {"1":{"stars":3,"bestGuesses":4}}.';
comment on column public.profiles.trophies is 'Unlocked story trophy/badge ids.';

create index if not exists profiles_xp_idx on public.profiles (xp desc);

-- ---------------------------------------------------------------------------
-- 2) XP ledger (idempotent)
-- ---------------------------------------------------------------------------
create table if not exists public.profile_xp_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  xp_delta int not null default 0,
  reason text not null,
  ref text not null unique,
  created_at timestamptz not null default now()
);

create index if not exists profile_xp_ledger_user_created_idx
  on public.profile_xp_ledger (user_id, created_at desc);

alter table public.profile_xp_ledger enable row level security;
revoke all on public.profile_xp_ledger from anon, authenticated;
grant all on public.profile_xp_ledger to service_role;

-- ---------------------------------------------------------------------------
-- 3) Level helper + XP award
-- ---------------------------------------------------------------------------
create or replace function public.level_from_xp(p_xp int)
returns int
language sql
immutable
as $$
  select greatest(1, floor(power(greatest(coalesce(p_xp, 0), 0)::numeric / 100.0, 2.0 / 3.0))::int + 1);
$$;

create or replace function public.award_profile_xp(
  p_user_id uuid,
  p_xp int,
  p_reason text,
  p_ref text
)
returns table (xp int, level int, applied boolean)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_rows int := 0;
  v_xp int := 0;
  v_level int := 1;
begin
  if p_xp is null or p_xp <= 0 then
    select p.xp, p.level into v_xp, v_level from public.profiles p where p.id = p_user_id;
    return query select coalesce(v_xp, 0), coalesce(v_level, 1), false;
    return;
  end if;

  if not exists (select 1 from auth.users u where u.id = p_user_id) then
    return query select 0, 1, false;
    return;
  end if;

  insert into public.profile_xp_ledger (user_id, xp_delta, reason, ref)
  values (p_user_id, p_xp, p_reason, p_ref)
  on conflict (ref) do nothing;
  get diagnostics v_rows = row_count;

  if v_rows > 0 then
    insert into public.profiles (id, display_name, xp, level)
    values (p_user_id, 'Oyuncu', p_xp, public.level_from_xp(p_xp))
    on conflict (id) do update
      set xp = public.profiles.xp + excluded.xp,
          level = public.level_from_xp(public.profiles.xp + excluded.xp),
          updated_at = now();
  end if;

  select p.xp, p.level into v_xp, v_level
  from public.profiles p
  where p.id = p_user_id;

  if not found then
    -- ensure profile row exists for visibility
    insert into public.profiles (id, display_name)
    values (p_user_id, 'Oyuncu')
    on conflict (id) do nothing;
    select p.xp, p.level into v_xp, v_level from public.profiles p where p.id = p_user_id;
  end if;

  return query select coalesce(v_xp, 0), coalesce(v_level, 1), (v_rows > 0);
end;
$$;

-- ---------------------------------------------------------------------------
-- 4) Daily guess: keep behavior + grant +50 XP on first daily finish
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
  shields int,
  xp_earned int,
  total_xp int,
  level int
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
  v_xp_earned int := 0;
  v_total_xp int := 0;
  v_level int := 1;
  v_xp_row record;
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

    if v_finished then
      select * into v_xp_row
      from public.award_profile_xp(
        p_user_id,
        50,
        'daily:finish',
        'daily-xp:' || p_user_id::text || ':' || p_day::text
      );
      if coalesce(v_xp_row.applied, false) then
        v_xp_earned := 50;
      end if;
      v_total_xp := coalesce(v_xp_row.xp, 0);
      v_level := coalesce(v_xp_row.level, 1);
    else
      select p.xp, p.level into v_total_xp, v_level
      from public.profiles p where p.id = p_user_id;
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
      coalesce(v_shields, 0),
      v_xp_earned,
      coalesce(v_total_xp, 0),
      coalesce(v_level, 1);
end;
$$;
-- ---------------------------------------------------------------------------
-- 5) Marathon: +15 XP per passed stage (idempotent per run)
-- ---------------------------------------------------------------------------
drop function if exists public.submit_marathon_run(uuid, uuid, int);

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
  total_shields int,
  xp_earned int,
  total_xp int,
  level int
)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_cap int := 15;
  v_existing public.marathon_runs%rowtype;
  v_rewarded_runs_today int := 0;
  v_rewarded boolean := false;
  v_gold_earned int := 0;
  v_stages int := greatest(0, coalesce(p_stages_passed, 0));
  v_wallet_gold int := 0;
  v_wallet_shields int := 0;
  v_ref text;
  v_xp_earned int := 0;
  v_total_xp int := 0;
  v_level int := 1;
  v_xp_row record;
begin
  if p_user_id is null then
    raise exception 'USER_REQUIRED';
  end if;

  if p_run_id is null then
    raise exception 'RUN_ID_REQUIRED';
  end if;

  if v_stages > 15 then
    v_stages := 15;
  end if;

  v_gold_earned := case
    when v_stages <= 0 then 0
    when v_stages <= 3 then v_stages * 3
    else 9 + (v_stages - 3) * 5
  end;

  v_ref := 'marathon:' || p_user_id::text || ':' || p_run_id::text;

  insert into public.wallets (user_id)
  values (p_user_id)
  on conflict (user_id) do nothing;

  select *
  into v_existing
  from public.marathon_runs r
  where r.run_id = p_run_id;

  if found then
    if v_existing.user_id <> p_user_id then
      raise exception 'RUN_OWNER_MISMATCH';
    end if;

    select count(*)::int
    into v_rewarded_runs_today
    from public.marathon_runs r
    where r.user_id = p_user_id
      and r.rewarded = true
      and (r.created_at at time zone 'Europe/Istanbul')::date = (now() at time zone 'Europe/Istanbul')::date;

    select w.gold, w.shields
    into v_wallet_gold, v_wallet_shields
    from public.wallets w
    where w.user_id = p_user_id;

    select p.xp, p.level into v_total_xp, v_level
    from public.profiles p
    where p.id = p_user_id;

    return query
      select
        v_existing.stages_passed,
        v_existing.gold_earned,
        v_existing.rewarded,
        v_rewarded_runs_today,
        coalesce(v_wallet_gold, 0),
        coalesce(v_wallet_shields, 0),
        0,
        coalesce(v_total_xp, 0),
        coalesce(v_level, 1);
    return;
  end if;

  select count(*)::int
  into v_rewarded_runs_today
  from public.marathon_runs r
  where r.user_id = p_user_id
    and r.rewarded = true
    and (r.created_at at time zone 'Europe/Istanbul')::date = (now() at time zone 'Europe/Istanbul')::date;

  v_rewarded := v_stages > 0 and v_rewarded_runs_today < v_cap;

  if not v_rewarded then
    v_gold_earned := 0;
  end if;

  insert into public.marathon_runs (
    user_id,
    run_id,
    stages_passed,
    gold_earned,
    rewarded
  )
  values (
    p_user_id,
    p_run_id,
    v_stages,
    v_gold_earned,
    v_rewarded
  );

  if v_rewarded and v_gold_earned > 0 then
    perform public.credit_wallet(
      p_user_id,
      v_gold_earned,
      0,
      'marathon:reward',
      v_ref
    );
    v_rewarded_runs_today := v_rewarded_runs_today + 1;
  end if;

  -- XP is granted once per run (idempotent by run ref), independent of daily gold cap.
  select * into v_xp_row
  from public.award_profile_xp(
    p_user_id,
    v_stages * 15,
    'marathon:stage',
    'marathon-xp:' || p_user_id::text || ':' || p_run_id::text
  );
  if coalesce(v_xp_row.applied, false) then
    v_xp_earned := v_stages * 15;
  end if;
  v_total_xp := coalesce(v_xp_row.xp, 0);
  v_level := coalesce(v_xp_row.level, 1);

  select w.gold, w.shields
  into v_wallet_gold, v_wallet_shields
  from public.wallets w
  where w.user_id = p_user_id;

  return query
    select
      v_stages,
      v_gold_earned,
      v_rewarded,
      v_rewarded_runs_today,
      coalesce(v_wallet_gold, 0),
      coalesce(v_wallet_shields, 0),
      v_xp_earned,
      v_total_xp,
      v_level;
end;
$$;
-- ---------------------------------------------------------------------------
-- 6) Duel finish: XP rewards (winner 60 total, loser/draw 20)
-- ---------------------------------------------------------------------------
create or replace function public.finish_match(p_room_id uuid, p_winner text)
returns void
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_room public.rooms%rowtype;
  v_p1_count int := 0;
  v_p2_count int := 0;
  v_match_no int := 0;
  v_user1 uuid;
  v_user2 uuid;
  v_gold1 int := 0;
  v_gold2 int := 0;
  v_xp1 int := 0;
  v_xp2 int := 0;
begin
  if p_winner not in ('1', '2', 'draw') then
    raise exception 'INVALID_WINNER';
  end if;

  select * into v_room
  from public.rooms
  where id = p_room_id
  for update;

  if not found then
    raise exception 'ROOM_NOT_FOUND';
  end if;

  if v_room.status <> 'playing' then
    return;
  end if;

  v_match_no := greatest(v_room.match_no, 1);

  if exists (
    select 1
    from public.matches m
    where m.room_id = p_room_id
      and m.match_no = v_match_no
  ) then
    return;
  end if;

  select
    count(*) filter (where player_num = 1),
    count(*) filter (where player_num = 2)
  into v_p1_count, v_p2_count
  from public.guesses
  where room_id = p_room_id;

  update public.rooms
  set status = 'finished',
      winner = p_winner,
      turn = 1,
      turn_deadline = null,
      last_move_at = now()
  where id = p_room_id;

  insert into public.matches (
    room_id,
    match_no,
    player1_id,
    player2_id,
    player1_name,
    player2_name,
    winner,
    p1_guesses,
    p2_guesses,
    duration_seconds
  )
  values (
    p_room_id,
    v_match_no,
    v_room.player1_id,
    v_room.player2_id,
    v_room.player1_name,
    v_room.player2_name,
    p_winner,
    v_p1_count,
    v_p2_count,
    greatest(0, floor(extract(epoch from (now() - v_room.created_at))))::int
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
    v_gold1 := case
      when p_winner = '1' then 30
      when p_winner = 'draw' then 12
      else 6
    end;
    v_xp1 := case when p_winner = '1' then 60 else 20 end;

    perform public.credit_wallet(
      v_user1,
      v_gold1,
      0,
      'duel:result',
      'match:' || p_room_id::text || ':' || v_match_no::text || ':' || v_user1::text
    );

    perform public.award_profile_xp(
      v_user1,
      v_xp1,
      'duel:finish',
      'match-xp:' || p_room_id::text || ':' || v_match_no::text || ':' || v_user1::text
    );
  end if;

  if v_user2 is not null then
    v_gold2 := case
      when p_winner = '2' then 30
      when p_winner = 'draw' then 12
      else 6
    end;
    v_xp2 := case when p_winner = '2' then 60 else 20 end;

    perform public.credit_wallet(
      v_user2,
      v_gold2,
      0,
      'duel:result',
      'match:' || p_room_id::text || ':' || v_match_no::text || ':' || v_user2::text
    );

    perform public.award_profile_xp(
      v_user2,
      v_xp2,
      'duel:finish',
      'match-xp:' || p_room_id::text || ':' || v_match_no::text || ':' || v_user2::text
    );
  end if;
end;
$$;
-- ---------------------------------------------------------------------------
-- 7) Story mode result submission (server-authoritative rewards/progression)
-- ---------------------------------------------------------------------------
create or replace function public.submit_story_result(
  p_user_id uuid,
  p_stage int,
  p_won boolean,
  p_guesses int
)
returns table (
  stage int,
  won boolean,
  stars int,
  best_stars int,
  best_guesses int,
  story_stage int,
  story_stars jsonb,
  trophies text[],
  xp_earned int,
  gold_earned int,
  total_xp int,
  level int,
  gold int,
  shields int
)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_profile public.profiles%rowtype;
  v_stage int := greatest(1, least(coalesce(p_stage, 1), 50));
  v_guesses int := greatest(1, least(coalesce(p_guesses, 6), 6));
  v_won boolean := coalesce(p_won, false);
  v_stars int := 0;
  v_prev record;
  v_prev_stars int := 0;
  v_prev_best int := 999;
  v_best_stars int := 0;
  v_best_guesses int := 999;
  v_story_stage int := 1;
  v_story_stars jsonb := '{}'::jsonb;
  v_trophies text[] := '{}'::text[];
  v_realm int := 1;
  v_stage_in_realm int := 1;
  v_is_boss boolean := false;
  v_is_realm_end boolean := false;
  v_realm_start int := 1;
  v_realm_end int := 10;
  v_gate_ok boolean := true;
  v_prev_realm_stars int := 0;
  v_xp_earned int := 0;
  v_gold_earned int := 0;
  v_total_xp int := 0;
  v_level int := 1;
  v_wallet_gold int := 0;
  v_wallet_shields int := 0;
  v_xp_row record;
  v_trophy_id text := null;
  i int;
  v_entry jsonb;
  v_s int;
begin
  if p_user_id is null then
    raise exception 'USER_REQUIRED';
  end if;
  if not exists (select 1 from auth.users u where u.id = p_user_id) then
    raise exception 'USER_NOT_FOUND';
  end if;

  insert into public.profiles (id, display_name)
  values (p_user_id, 'Oyuncu')
  on conflict (id) do nothing;

  select * into v_profile
  from public.profiles p
  where p.id = p_user_id
  for update;

  v_story_stage := greatest(1, least(coalesce(v_profile.story_stage, 1), 50));
  v_story_stars := coalesce(v_profile.story_stars, '{}'::jsonb);
  v_trophies := coalesce(v_profile.trophies, '{}'::text[]);
  v_total_xp := coalesce(v_profile.xp, 0);
  v_level := coalesce(v_profile.level, 1);

  v_realm := ((v_stage - 1) / 10) + 1;
  v_stage_in_realm := ((v_stage - 1) % 10) + 1;
  v_is_boss := v_stage_in_realm = 5;
  v_is_realm_end := v_stage_in_realm = 10;
  v_realm_start := ((v_realm - 1) * 10) + 1;
  v_realm_end := v_realm * 10;

  -- gate check for entering this realm
  if v_realm > 1 then
    v_prev_realm_stars := 0;
    for i in ((v_realm - 2) * 10 + 1)..((v_realm - 1) * 10) loop
      v_entry := v_story_stars -> i::text;
      v_s := coalesce((v_entry ->> 'stars')::int, 0);
      v_prev_realm_stars := v_prev_realm_stars + greatest(0, least(v_s, 3));
    end loop;
    v_gate_ok := v_prev_realm_stars >= 22;
  end if;

  if v_stage > v_story_stage then
    raise exception 'STAGE_LOCKED';
  end if;
  if not v_gate_ok then
    raise exception 'REALM_GATE_LOCKED';
  end if;

  select
    coalesce((v_story_stars -> v_stage::text ->> 'stars')::int, 0) as stars,
    coalesce((v_story_stars -> v_stage::text ->> 'bestGuesses')::int, 999) as best_guesses
  into v_prev;
  v_prev_stars := coalesce(v_prev.stars, 0);
  v_prev_best := coalesce(v_prev.best_guesses, 999);

  if v_won then
    v_stars := case
      when v_guesses <= 4 then 3
      when v_guesses = 5 then 2
      else 1
    end;
  else
    v_stars := 0;
  end if;

  v_best_stars := greatest(v_prev_stars, v_stars);
  if v_won then
    v_best_guesses := least(v_prev_best, v_guesses);
  else
    v_best_guesses := v_prev_best;
  end if;

  if v_won then
    v_story_stars := jsonb_set(
      coalesce(v_story_stars, '{}'::jsonb),
      array[v_stage::text],
      jsonb_build_object('stars', v_best_stars, 'bestGuesses', v_best_guesses),
      true
    );

    -- unlock next stage (respect gate when crossing realms)
    if v_stage >= v_story_stage then
      if v_is_realm_end then
        -- compute stars for current realm including this result
        v_prev_realm_stars := 0;
        for i in v_realm_start..v_realm_end loop
          v_entry := v_story_stars -> i::text;
          v_s := coalesce((v_entry ->> 'stars')::int, 0);
          v_prev_realm_stars := v_prev_realm_stars + greatest(0, least(v_s, 3));
        end loop;
        if v_prev_realm_stars >= 22 and v_stage < 50 then
          v_story_stage := greatest(v_story_stage, v_stage + 1);
        else
          v_story_stage := greatest(v_story_stage, v_stage);
        end if;
      else
        v_story_stage := greatest(v_story_stage, least(v_stage + 1, 50));
      end if;
    end if;

    -- rewards
    if v_is_realm_end then
      v_trophy_id := case v_realm
        when 1 then 'realm-1-cirak-koyu'
        when 2 then 'realm-2-sozcu-kutuphanesi'
        when 3 then 'realm-3-bilge-kulesi'
        when 4 then 'realm-4-kraliyet-avlusu'
        when 5 then 'realm-5-buyuk-taht'
        else 'realm-' || v_realm::text
      end;

      -- base completion reward once
      if not exists (
        select 1 from public.profile_xp_ledger l
        where l.ref = 'story-reward:' || p_user_id::text || ':' || v_stage::text || ':base'
      ) then
        perform public.credit_wallet(p_user_id, 100, 0, 'story:realm_end', 'story-gold:' || p_user_id::text || ':' || v_stage::text || ':base');
        select * into v_xp_row from public.award_profile_xp(p_user_id, 200, 'story:realm_end', 'story-reward:' || p_user_id::text || ':' || v_stage::text || ':base');
        if coalesce(v_xp_row.applied, false) then v_xp_earned := v_xp_earned + 200; end if;
        v_gold_earned := v_gold_earned + 100;
        v_total_xp := coalesce(v_xp_row.xp, v_total_xp);
        v_level := coalesce(v_xp_row.level, v_level);
      end if;

      if not (v_trophy_id = any(v_trophies)) then
        v_trophies := array_append(v_trophies, v_trophy_id);
      end if;
    elsif v_is_boss then
      if not exists (
        select 1 from public.profile_xp_ledger l
        where l.ref = 'story-reward:' || p_user_id::text || ':' || v_stage::text || ':base'
      ) then
        perform public.credit_wallet(p_user_id, 50, 0, 'story:boss', 'story-gold:' || p_user_id::text || ':' || v_stage::text || ':base');
        select * into v_xp_row from public.award_profile_xp(p_user_id, 100, 'story:boss', 'story-reward:' || p_user_id::text || ':' || v_stage::text || ':base');
        if coalesce(v_xp_row.applied, false) then v_xp_earned := v_xp_earned + 100; end if;
        v_gold_earned := v_gold_earned + 50;
        v_total_xp := coalesce(v_xp_row.xp, v_total_xp);
        v_level := coalesce(v_xp_row.level, v_level);
      end if;
    else
      -- normal stage: base reward once on first completion
      if not exists (
        select 1 from public.profile_xp_ledger l
        where l.ref = 'story-reward:' || p_user_id::text || ':' || v_stage::text || ':base'
      ) then
        perform public.credit_wallet(p_user_id, 15, 0, 'story:stage', 'story-gold:' || p_user_id::text || ':' || v_stage::text || ':base');
        select * into v_xp_row from public.award_profile_xp(p_user_id, 40, 'story:stage', 'story-reward:' || p_user_id::text || ':' || v_stage::text || ':base');
        if coalesce(v_xp_row.applied, false) then v_xp_earned := v_xp_earned + 40; end if;
        v_gold_earned := v_gold_earned + 15;
        v_total_xp := coalesce(v_xp_row.xp, v_total_xp);
        v_level := coalesce(v_xp_row.level, v_level);
      end if;

      -- one-time 3-star upgrade bonus (normal stages only)
      if v_best_stars = 3 and v_prev_stars < 3 then
        if not exists (
          select 1 from public.profile_xp_ledger l
          where l.ref = 'story-reward:' || p_user_id::text || ':' || v_stage::text || ':star3'
        ) then
          perform public.credit_wallet(p_user_id, 10, 0, 'story:star3', 'story-gold:' || p_user_id::text || ':' || v_stage::text || ':star3');
          select * into v_xp_row from public.award_profile_xp(p_user_id, 20, 'story:star3', 'story-reward:' || p_user_id::text || ':' || v_stage::text || ':star3');
          if coalesce(v_xp_row.applied, false) then v_xp_earned := v_xp_earned + 20; end if;
          v_gold_earned := v_gold_earned + 10;
          v_total_xp := coalesce(v_xp_row.xp, v_total_xp);
          v_level := coalesce(v_xp_row.level, v_level);
        end if;
      end if;
    end if;
  end if;

  -- persist profile progression
  update public.profiles p
  set story_stage = v_story_stage,
      story_stars = v_story_stars,
      trophies = v_trophies,
      xp = coalesce((select p2.xp from public.profiles p2 where p2.id = p_user_id), v_total_xp),
      level = coalesce((select p2.level from public.profiles p2 where p2.id = p_user_id), v_level),
      updated_at = now()
  where p.id = p_user_id;

  select p.xp, p.level, p.story_stage, p.story_stars, p.trophies
  into v_total_xp, v_level, v_story_stage, v_story_stars, v_trophies
  from public.profiles p
  where p.id = p_user_id;

  insert into public.wallets (user_id) values (p_user_id) on conflict (user_id) do nothing;
  select w.gold, w.shields into v_wallet_gold, v_wallet_shields
  from public.wallets w where w.user_id = p_user_id;

  return query select
    v_stage,
    v_won,
    v_stars,
    v_best_stars,
    case when v_best_guesses = 999 then 0 else v_best_guesses end,
    v_story_stage,
    v_story_stars,
    v_trophies,
    v_xp_earned,
    v_gold_earned,
    coalesce(v_total_xp, 0),
    coalesce(v_level, 1),
    coalesce(v_wallet_gold, 0),
    coalesce(v_wallet_shields, 0);
end;
$$;
-- ---------------------------------------------------------------------------
-- 8) Leaderboard views: expose level/xp for avatar frames
-- ---------------------------------------------------------------------------
drop view if exists public.leaderboard_duel_weekly;
drop view if exists public.leaderboard_daily_weekly;
drop view if exists public.leaderboard_marathon_weekly;
drop view if exists public.weekly_champions;
drop view if exists public.leaderboard_duel;
drop view if exists public.leaderboard_daily;
drop view if exists public.leaderboard_marathon;

create view public.leaderboard_duel as
with agg as (
  select
    p.id,
    p.display_name,
    p.avatar_url,
    coalesce(p.level, 1) as level,
    coalesce(p.xp, 0) as xp,
    count(m.id)::int as games,
    count(m.id) filter (
      where (m.winner = '1' and m.player1_id = p.id::text)
         or (m.winner = '2' and m.player2_id = p.id::text)
    )::int as wins,
    count(m.id) filter (where m.winner = 'draw')::int as draws,
    max(m.finished_at) as last_match_at
  from public.profiles p
  left join public.matches m
    on m.player1_id = p.id::text or m.player2_id = p.id::text
  where p.is_public
  group by p.id, p.display_name, p.avatar_url, p.level, p.xp
  having count(m.id) > 0
)
select
  id,
  display_name,
  avatar_url,
  level,
  xp,
  games,
  wins,
  draws,
  greatest(games - wins - draws, 0) as losses,
  case when games = 0 then 0 else round(100.0 * wins / games, 1) end as win_rate,
  last_match_at
from agg;

create view public.leaderboard_daily as
with agg as (
  select
    p.id,
    p.display_name,
    p.avatar_url,
    coalesce(p.level, 1) as level,
    coalesce(p.xp, 0) as xp,
    count(d.id)::int as games,
    count(d.id) filter (where d.won)::int as wins,
    max(d.day) as last_day
  from public.profiles p
  left join public.daily_results d
    on d.user_id = p.id
  where p.is_public
  group by p.id, p.display_name, p.avatar_url, p.level, p.xp
  having count(d.id) > 0
)
select
  id,
  display_name,
  avatar_url,
  level,
  xp,
  games,
  wins,
  greatest(games - wins, 0) as losses,
  case when games = 0 then 0 else round(100.0 * wins / games, 1) end as win_rate,
  last_day
from agg;

create view public.leaderboard_duel_weekly as
with bounds as (
  select public.week_start_istanbul() as week_start
),
agg as (
  select
    p.id,
    p.display_name,
    p.avatar_url,
    coalesce(p.level, 1) as level,
    coalesce(p.xp, 0) as xp,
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
  group by p.id, p.display_name, p.avatar_url, p.level, p.xp
  having count(m.id) > 0
)
select
  id,
  display_name,
  avatar_url,
  level,
  xp,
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
    coalesce(p.level, 1) as level,
    coalesce(p.xp, 0) as xp,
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
  group by p.id, p.display_name, p.avatar_url, p.level, p.xp
  having count(d.id) > 0
)
select
  id,
  display_name,
  avatar_url,
  level,
  xp,
  games,
  wins,
  greatest(games - wins, 0) as losses,
  case when games = 0 then 0 else round(100.0 * wins / games, 1) end as win_rate,
  last_day
from agg;

create view public.leaderboard_marathon as
with agg as (
  select
    p.id,
    p.display_name,
    p.avatar_url,
    coalesce(p.level, 1) as level,
    coalesce(p.xp, 0) as xp,
    count(r.id)::int as runs,
    coalesce(max(r.stages_passed), 0)::int as best_stage,
    coalesce(sum(r.stages_passed), 0)::int as total_stages,
    coalesce(sum(r.gold_earned), 0)::int as total_gold,
    max(r.created_at) as last_played_at
  from public.profiles p
  join public.marathon_runs r
    on r.user_id = p.id
  where p.is_public
  group by p.id, p.display_name, p.avatar_url, p.level, p.xp
  having count(r.id) > 0
)
select
  id,
  display_name,
  avatar_url,
  level,
  xp,
  runs,
  best_stage,
  total_stages,
  total_gold,
  last_played_at
from agg;

create view public.leaderboard_marathon_weekly as
with bounds as (
  select public.week_start_istanbul() as week_start
),
agg as (
  select
    p.id,
    p.display_name,
    p.avatar_url,
    coalesce(p.level, 1) as level,
    coalesce(p.xp, 0) as xp,
    count(r.id)::int as runs,
    coalesce(max(r.stages_passed), 0)::int as best_stage,
    coalesce(sum(r.stages_passed), 0)::int as total_stages,
    coalesce(sum(r.gold_earned), 0)::int as total_gold,
    max(r.created_at) as last_played_at
  from public.profiles p
  cross join bounds b
  join public.marathon_runs r
    on r.user_id = p.id
   and r.created_at >= (b.week_start::timestamp at time zone 'Europe/Istanbul')
   and r.created_at < ((b.week_start + 7)::timestamp at time zone 'Europe/Istanbul')
  where p.is_public
  group by p.id, p.display_name, p.avatar_url, p.level, p.xp
  having count(r.id) > 0
)
select
  id,
  display_name,
  avatar_url,
  level,
  xp,
  runs,
  best_stage,
  total_stages,
  total_gold,
  last_played_at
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
-- 9) Privileges
-- ---------------------------------------------------------------------------
revoke all on function public.level_from_xp(int) from public, anon, authenticated;
grant execute on function public.level_from_xp(int) to service_role;

revoke all on function public.award_profile_xp(uuid, int, text, text) from public, anon, authenticated;
grant execute on function public.award_profile_xp(uuid, int, text, text) to service_role;

revoke all on function public.submit_story_result(uuid, int, boolean, int) from public, anon, authenticated;
grant execute on function public.submit_story_result(uuid, int, boolean, int) to service_role;

revoke all on function public.append_daily_guess(text, uuid, date, text, text, text, boolean) from public, anon, authenticated;
grant execute on function public.append_daily_guess(text, uuid, date, text, text, text, boolean) to service_role;

revoke all on function public.submit_marathon_run(uuid, uuid, int) from public, anon, authenticated;
grant execute on function public.submit_marathon_run(uuid, uuid, int) to service_role;

revoke all on function public.finish_match(uuid, text) from public, anon, authenticated;
grant execute on function public.finish_match(uuid, text) to service_role;

-- Views are readable by service_role; anon/authenticated access is controlled by app layer/RLS patterns.
grant select on public.leaderboard_duel to anon, authenticated, service_role;
grant select on public.leaderboard_daily to anon, authenticated, service_role;
grant select on public.leaderboard_duel_weekly to anon, authenticated, service_role;
grant select on public.leaderboard_daily_weekly to anon, authenticated, service_role;
grant select on public.leaderboard_marathon to anon, authenticated, service_role;
grant select on public.leaderboard_marathon_weekly to anon, authenticated, service_role;
grant select on public.weekly_champions to anon, authenticated, service_role;
