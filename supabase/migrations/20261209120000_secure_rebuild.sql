-- ============================================================================
-- Kelime Düellosu - güvenli şema yeniden kurulumu
-- Test verisi olduğu için mevcut oyun tabloları silinip yeniden oluşturulur.
-- auth.users ve mevcut hesaplar korunur.
-- Supabase SQL Editor'de tek seferde çalıştırılabilir.
--
-- !! DİKKAT: Bu dosya mevcut oyun verilerini (odalar, tahminler, günlük
-- !! sonuçlar) SİLER. Yalnızca ilk temiz kurulumda BİR KEZ çalıştırın.
-- !! Yayına alındıktan sonra tekrar çalıştırmayın.
-- ============================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Eski nesneleri temizle
-- ---------------------------------------------------------------------------
drop view if exists public.leaderboard_daily;
drop view if exists public.leaderboard_duel;

drop function if exists public.append_daily_guess(text, uuid, date, text, text, text, boolean);
drop function if exists public.request_rematch(uuid, text);
drop function if exists public.leave_room(uuid, text);
drop function if exists public.claim_timeout(uuid, text);
drop function if exists public.commit_guess(uuid, text, text, text);
drop function if exists public.begin_guess(uuid, text, text);
drop function if exists public.submit_word(uuid, text, text);
drop function if exists public.join_room(text, text, text);
drop function if exists public.create_room(text, text, text);
drop function if exists public.finish_match(uuid, text);
drop function if exists public.can_view_profile(uuid);

drop table if exists public.daily_results cascade;
drop table if exists public.matches cascade;
drop table if exists public.guesses cascade;
drop table if exists public.room_secrets cascade;
drop table if exists public.rooms cascade;
drop table if exists public.profiles cascade;

drop trigger if exists on_auth_user_created on auth.users;

-- ---------------------------------------------------------------------------
-- Profiller
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(trim(display_name)) between 1 and 32),
  avatar_url text,
  is_public boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Odalar
-- ---------------------------------------------------------------------------
create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z2-9]{4,12}$'),
  status text not null default 'waiting'
    check (status in ('waiting', 'setting', 'playing', 'finished', 'abandoned')),
  mode text not null default 'duel' check (mode in ('duel')),
  player1_id text not null,
  player2_id text,
  player1_name text not null check (char_length(trim(player1_name)) between 1 and 40),
  player2_name text check (player2_name is null or char_length(trim(player2_name)) between 1 and 40),
  player1_word_set boolean not null default false,
  player2_word_set boolean not null default false,
  turn int not null default 1 check (turn in (1, 2)),
  winner text check (winner is null or winner in ('1', '2', 'draw')),
  match_no int not null default 0,
  rematch_p1 boolean not null default false,
  rematch_p2 boolean not null default false,
  last_move_at timestamptz not null default now(),
  turn_deadline timestamptz,
  closed_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint rooms_players_differ check (player2_id is null or player2_id <> player1_id)
);

create index rooms_status_updated_idx on public.rooms (status, updated_at desc);
create index rooms_player1_idx on public.rooms (player1_id);
create index rooms_player2_idx on public.rooms (player2_id);

-- ---------------------------------------------------------------------------
-- Gizli kelimeler (yalnızca service_role erişebilir)
-- ---------------------------------------------------------------------------
create table public.room_secrets (
  room_id uuid primary key references public.rooms(id) on delete cascade,
  player1_word text check (player1_word is null or player1_word ~ U&'^[A-Z\00C7\011E\0130\00D6\015E\00DC]{5}$'),
  player2_word text check (player2_word is null or player2_word ~ U&'^[A-Z\00C7\011E\0130\00D6\015E\00DC]{5}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Tahminler
-- ---------------------------------------------------------------------------
create table public.guesses (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  player_num int not null check (player_num in (1, 2)),
  guess_no int not null check (guess_no between 1 and 20),
  guess text not null check (char_length(guess) = 5),
  result text not null check (result ~ '^[GYX]{5}$'),
  created_at timestamptz not null default now(),
  unique (room_id, player_num, guess_no)
);

create index guesses_room_created_idx on public.guesses (room_id, created_at);

-- ---------------------------------------------------------------------------
-- Biten maç arşivi
-- ---------------------------------------------------------------------------
create table public.matches (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null,
  match_no int not null,
  player1_id text,
  player2_id text,
  player1_name text,
  player2_name text,
  winner text not null check (winner in ('1', '2', 'draw')),
  p1_guesses int not null default 0,
  p2_guesses int not null default 0,
  duration_seconds int,
  finished_at timestamptz not null default now(),
  unique (room_id, match_no)
);

create index matches_player1_idx on public.matches (player1_id, finished_at desc);
create index matches_player2_idx on public.matches (player2_id, finished_at desc);

-- ---------------------------------------------------------------------------
-- Günlük mod sonuçları
-- ---------------------------------------------------------------------------
create table public.daily_results (
  id uuid primary key default gen_random_uuid(),
  player_key text not null,
  user_id uuid references auth.users(id) on delete set null,
  day date not null,
  target text not null check (target ~ U&'^[A-Z\00C7\011E\0130\00D6\015E\00DC]{5}$'),
  guesses jsonb not null default '[]'::jsonb,
  won boolean not null default false,
  attempts int not null default 0 check (attempts between 0 and 6),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (player_key, day)
);

create index daily_results_user_day_idx on public.daily_results (user_id, day desc);
create index daily_results_day_idx on public.daily_results (day desc);

-- ---------------------------------------------------------------------------
-- updated_at trigger
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create trigger rooms_set_updated_at
  before update on public.rooms
  for each row execute function public.set_updated_at();

create trigger room_secrets_set_updated_at
  before update on public.room_secrets
  for each row execute function public.set_updated_at();

create trigger daily_results_set_updated_at
  before update on public.daily_results
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Yeni kullanıcı -> profil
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
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public;
revoke all on function public.handle_new_user() from anon;
revoke all on function public.handle_new_user() from authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Mevcut hesaplar için profilleri tamamla
insert into public.profiles (id, display_name)
select
  u.id,
  coalesce(
    nullif(left(trim(u.raw_user_meta_data ->> 'username'), 32), ''),
    nullif(left(trim(u.raw_user_meta_data ->> 'full_name'), 32), ''),
    nullif(left(split_part(coalesce(u.email, ''), '@', 1), 32), ''),
    'Oyuncu'
  )
from auth.users u
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Oyun fonksiyonları
-- ---------------------------------------------------------------------------
create or replace function public.create_room(p_code text, p_player_id text, p_name text)
returns table (room_id uuid, room_code text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  insert into public.rooms (code, status, player1_id, player1_name)
  values (p_code, 'waiting', p_player_id, trim(p_name))
  returning id into v_id;

  insert into public.room_secrets (room_id) values (v_id);

  return query select v_id, p_code;
end;
$$;

create or replace function public.join_room(p_code text, p_player_id text, p_name text)
returns table (room_id uuid, room_code text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.rooms%rowtype;
begin
  select * into v_room
  from public.rooms
  where code = p_code
  for update;

  if not found then
    raise exception 'ROOM_NOT_FOUND';
  end if;

  if v_room.player1_id = p_player_id or v_room.player2_id = p_player_id then
    return query select v_room.id, v_room.code;
    return;
  end if;

  if v_room.status <> 'waiting' or v_room.player2_id is not null then
    raise exception 'ROOM_FULL';
  end if;

  update public.rooms
  set player2_id = p_player_id,
      player2_name = trim(p_name),
      status = 'setting',
      last_move_at = now(),
      updated_at = now()
  where id = v_room.id;

  return query select v_room.id, v_room.code;
end;
$$;

create or replace function public.submit_word(p_room_id uuid, p_player_id text, p_word text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.rooms%rowtype;
  v_me int;
  v_both_set boolean;
begin
  select * into v_room
  from public.rooms
  where id = p_room_id
  for update;

  if not found then
    raise exception 'ROOM_NOT_FOUND';
  end if;

  if v_room.status not in ('waiting', 'setting') then
    raise exception 'WORD_PHASE_OVER';
  end if;

  if v_room.player1_id = p_player_id then
    v_me := 1;
  elsif v_room.player2_id = p_player_id then
    v_me := 2;
  else
    raise exception 'NOT_MEMBER';
  end if;

  if (v_me = 1 and v_room.player1_word_set) or (v_me = 2 and v_room.player2_word_set) then
    raise exception 'WORD_ALREADY_SET';
  end if;

  insert into public.room_secrets (room_id) values (p_room_id)
  on conflict (room_id) do nothing;

  if v_me = 1 then
    update public.room_secrets set player1_word = p_word where room_id = p_room_id;
  else
    update public.room_secrets set player2_word = p_word where room_id = p_room_id;
  end if;

  v_both_set := (v_me = 1 and v_room.player2_word_set) or (v_me = 2 and v_room.player1_word_set);

  update public.rooms
  set player1_word_set = case when v_me = 1 then true else player1_word_set end,
      player2_word_set = case when v_me = 2 then true else player2_word_set end,
      status = case when v_both_set then 'playing' else status end,
      turn = case when v_both_set then 1 else turn end,
      turn_deadline = case when v_both_set then now() + interval '90 seconds' else turn_deadline end,
      last_move_at = now(),
      updated_at = now()
  where id = p_room_id;
end;
$$;

create or replace function public.begin_guess(p_room_id uuid, p_player_id text, p_guess text)
returns table (target_word text, player_num int, guess_no int)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_room public.rooms%rowtype;
  v_me int;
  v_target text;
  v_count int;
  v_opp_count int;
begin
  select * into v_room
  from public.rooms
  where id = p_room_id
  for update;

  if not found then
    raise exception 'ROOM_NOT_FOUND';
  end if;

  if v_room.status <> 'playing' then
    raise exception 'GAME_NOT_ACTIVE';
  end if;

  if v_room.player1_id = p_player_id then
    v_me := 1;
  elsif v_room.player2_id = p_player_id then
    v_me := 2;
  else
    raise exception 'NOT_MEMBER';
  end if;

  if v_room.turn <> v_me then
    raise exception 'NOT_YOUR_TURN';
  end if;

  if v_room.turn_deadline is not null and v_room.turn_deadline < now() then
    select count(*) into v_opp_count
    from public.guesses g
    where g.room_id = p_room_id and g.player_num = case when v_me = 1 then 2 else 1 end;

    -- Rakip tahmin hakkını tükettiyse süre dolsa bile sıra sahibi devam edebilir.
    if v_opp_count < 6 then
      raise exception 'TURN_EXPIRED';
    end if;
  end if;

  select count(*) into v_count
  from public.guesses
  where room_id = p_room_id and player_num = v_me;

  if v_count >= 6 then
    raise exception 'NO_GUESSES_LEFT';
  end if;

  select case when v_me = 1 then player2_word else player1_word end
  into v_target
  from public.room_secrets
  where room_id = p_room_id;

  if v_target is null then
    raise exception 'OPPONENT_WORD_MISSING';
  end if;

  return query select v_target, v_me, v_count + 1;
end;
$$;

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
begin
  select * into v_room
  from public.rooms
  where id = p_room_id
  for update;

  if not found or v_room.status = 'finished' then
    return;
  end if;

  v_match_no := v_room.match_no + 1;

  select count(*) into v_p1 from public.guesses where room_id = p_room_id and player_num = 1;
  select count(*) into v_p2 from public.guesses where room_id = p_room_id and player_num = 2;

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
end;
$$;

create or replace function public.commit_guess(
  p_room_id uuid,
  p_player_id text,
  p_guess text,
  p_result text
)
returns table (status text, winner text, turn int)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.rooms%rowtype;
  v_me int;
  v_opp int;
  v_count int;
  v_opp_count int;
  v_finished boolean := false;
  v_winner text;
  v_next_turn int;
begin
  select * into v_room
  from public.rooms
  where id = p_room_id
  for update;

  if not found then
    raise exception 'ROOM_NOT_FOUND';
  end if;

  if v_room.status <> 'playing' then
    raise exception 'GAME_NOT_ACTIVE';
  end if;

  if v_room.player1_id = p_player_id then
    v_me := 1;
  elsif v_room.player2_id = p_player_id then
    v_me := 2;
  else
    raise exception 'NOT_MEMBER';
  end if;

  if v_room.turn <> v_me then
    raise exception 'NOT_YOUR_TURN';
  end if;

  v_opp := case when v_me = 1 then 2 else 1 end;

  select count(*) into v_opp_count
  from public.guesses
  where room_id = p_room_id and player_num = v_opp;

  if v_room.turn_deadline is not null and v_room.turn_deadline < now() then
    -- Rakip tahmin hakkını tükettiyse süre dolsa bile sıra sahibi devam edebilir.
    if v_opp_count < 6 then
      raise exception 'TURN_EXPIRED';
    end if;
  end if;

  select count(*) into v_count
  from public.guesses
  where room_id = p_room_id and player_num = v_me;

  if v_count >= 6 then
    raise exception 'NO_GUESSES_LEFT';
  end if;

  insert into public.guesses (room_id, player_num, guess_no, guess, result)
  values (p_room_id, v_me, v_count + 1, p_guess, p_result);

  if p_result = 'GGGGG' then
    v_finished := true;
    v_winner := v_me::text;
  elsif (v_count + 1) >= 6 and v_opp_count >= 6 then
    v_finished := true;
    v_winner := 'draw';
  end if;

  if v_finished then
    perform public.finish_match(p_room_id, v_winner);
    return query
      select r.status, r.winner, r.turn
      from public.rooms r
      where r.id = p_room_id;
    return;
  end if;

  if v_opp_count >= 6 then
    v_next_turn := v_me;
  else
    v_next_turn := v_opp;
  end if;

  update public.rooms
  set turn = v_next_turn,
      turn_deadline = now() + interval '90 seconds',
      last_move_at = now(),
      updated_at = now()
  where id = p_room_id;

  return query select 'playing'::text, null::text, v_next_turn;
end;
$$;

create or replace function public.claim_timeout(p_room_id uuid, p_player_id text)
returns table (turn int, turn_deadline timestamptz)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.rooms%rowtype;
  v_me int;
  v_count int;
begin
  select * into v_room
  from public.rooms
  where id = p_room_id
  for update;

  if not found then
    raise exception 'ROOM_NOT_FOUND';
  end if;

  if v_room.status <> 'playing' then
    raise exception 'GAME_NOT_ACTIVE';
  end if;

  if v_room.player1_id = p_player_id then
    v_me := 1;
  elsif v_room.player2_id = p_player_id then
    v_me := 2;
  else
    raise exception 'NOT_MEMBER';
  end if;

  if v_room.turn = v_me then
    raise exception 'NOT_WAITING';
  end if;

  if v_room.turn_deadline is null or v_room.turn_deadline > now() then
    raise exception 'NOT_EXPIRED';
  end if;

  select count(*) into v_count
  from public.guesses
  where room_id = p_room_id and player_num = v_me;

  if v_count >= 6 then
    raise exception 'NO_GUESSES_LEFT';
  end if;

  update public.rooms
  set turn = v_me,
      turn_deadline = now() + interval '90 seconds',
      last_move_at = now(),
      updated_at = now()
  where id = p_room_id;

  return query select v_me, now() + interval '90 seconds';
end;
$$;

create or replace function public.leave_room(p_room_id uuid, p_player_id text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.rooms%rowtype;
  v_me int;
  v_winner text;
begin
  select * into v_room
  from public.rooms
  where id = p_room_id
  for update;

  if not found then
    raise exception 'ROOM_NOT_FOUND';
  end if;

  if v_room.player1_id = p_player_id then
    v_me := 1;
  elsif v_room.player2_id = p_player_id then
    v_me := 2;
  else
    raise exception 'NOT_MEMBER';
  end if;

  if v_room.status = 'abandoned' then
    return;
  end if;

  if v_room.status = 'playing' then
    v_winner := case when v_me = 1 then '2' else '1' end;
    perform public.finish_match(p_room_id, v_winner);
    update public.rooms set closed_reason = 'left' where id = p_room_id;
  elsif v_room.status = 'finished' then
    update public.rooms set closed_reason = 'left', rematch_p1 = false, rematch_p2 = false where id = p_room_id;
  else
    update public.rooms
    set status = 'abandoned', closed_reason = 'left', updated_at = now()
    where id = p_room_id;
  end if;
end;
$$;

create or replace function public.request_rematch(p_room_id uuid, p_player_id text)
returns table (reset boolean)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.rooms%rowtype;
  v_me int;
begin
  select * into v_room
  from public.rooms
  where id = p_room_id
  for update;

  if not found then
    raise exception 'ROOM_NOT_FOUND';
  end if;

  if v_room.status <> 'finished' then
    raise exception 'GAME_NOT_FINISHED';
  end if;

  if v_room.closed_reason = 'left' then
    raise exception 'OPPONENT_LEFT';
  end if;

  if v_room.player1_id = p_player_id then
    v_me := 1;
  elsif v_room.player2_id = p_player_id then
    v_me := 2;
  else
    raise exception 'NOT_MEMBER';
  end if;

  update public.rooms
  set rematch_p1 = case when v_me = 1 then true else rematch_p1 end,
      rematch_p2 = case when v_me = 2 then true else rematch_p2 end,
      updated_at = now()
  where id = p_room_id;

  select * into v_room from public.rooms where id = p_room_id;

  if v_room.rematch_p1 and v_room.rematch_p2 then
    delete from public.guesses where room_id = p_room_id;
    update public.room_secrets
    set player1_word = null, player2_word = null
    where room_id = p_room_id;

    update public.rooms
    set status = 'setting',
        player1_word_set = false,
        player2_word_set = false,
        turn = 1,
        winner = null,
        rematch_p1 = false,
        rematch_p2 = false,
        closed_reason = null,
        turn_deadline = null,
        last_move_at = now(),
        updated_at = now()
    where id = p_room_id;

    return query select true;
  end if;

  return query select false;
end;
$$;

-- ---------------------------------------------------------------------------
-- Günlük mod: tek oyun, atomik tahmin ekleme
-- ---------------------------------------------------------------------------
create or replace function public.append_daily_guess(
  p_player_key text,
  p_user_id uuid,
  p_day date,
  p_target text,
  p_guess text,
  p_result text,
  p_won boolean
)
returns table (attempts int, won boolean, finished boolean, target text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.daily_results%rowtype;
  v_attempts int;
  v_finished boolean;
begin
  insert into public.daily_results (player_key, user_id, day, target, guesses, won, attempts)
  values (p_player_key, p_user_id, p_day, p_target, '[]'::jsonb, false, 0)
  on conflict (player_key, day) do nothing;

  select * into v_row
  from public.daily_results
  where player_key = p_player_key and day = p_day
  for update;

  if v_row.target <> p_target then
    raise exception 'DAILY_TARGET_MISMATCH';
  end if;

  if v_row.attempts >= 6 or v_row.won then
    raise exception 'DAILY_DONE';
  end if;

  v_attempts := v_row.attempts + 1;
  v_finished := p_won or v_attempts >= 6;

  update public.daily_results
  set guesses = coalesce(guesses, '[]'::jsonb)
        || jsonb_build_array(jsonb_build_object('guess', p_guess, 'result', p_result)),
      attempts = v_attempts,
      won = p_won,
      updated_at = now()
  where id = v_row.id;

  return query select v_attempts, p_won, v_finished, p_target;
end;
$$;

-- ---------------------------------------------------------------------------
-- Leaderboard görünümleri
-- ---------------------------------------------------------------------------
create view public.leaderboard_duel as
with agg as (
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
  left join public.matches m
    on m.player1_id = p.id::text or m.player2_id = p.id::text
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

create view public.leaderboard_daily as
with agg as (
  select
    p.id,
    p.display_name,
    p.avatar_url,
    count(d.id)::int as games,
    count(d.id) filter (where d.won)::int as wins,
    max(d.day) as last_day
  from public.profiles p
  join public.daily_results d on d.user_id = p.id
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

-- ---------------------------------------------------------------------------
-- RLS ve yetkiler
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.rooms enable row level security;
alter table public.room_secrets enable row level security;
alter table public.guesses enable row level security;
alter table public.matches enable row level security;
alter table public.daily_results enable row level security;

-- NOT: `force row level security` KULLANILMAZ.
-- Bu projede tetikleyici ve yardımcı fonksiyonlar (handle_new_user,
-- can_view_profile) ile leaderboard görünümleri tablo sahibi (postgres)
-- olarak çalışır. FORCE, tablo sahibini de RLS'e tabi tuttuğu için bu
-- işlemler sıfır satır görür ve kayıt/görünümler bozulur. anon ve
-- authenticated rolleri için RLS zaten etkindir; oyun tablolarına
-- doğrudan erişim yetkisi de verilmez.

-- Oyun tabloları yalnızca service_role tarafından kullanılır.
revoke all on public.rooms from anon, authenticated;
revoke all on public.room_secrets from anon, authenticated;
revoke all on public.guesses from anon, authenticated;
revoke all on public.matches from anon, authenticated;
revoke all on public.daily_results from anon, authenticated;

grant all on public.rooms to service_role;
grant all on public.room_secrets to service_role;
grant all on public.guesses to service_role;
grant all on public.matches to service_role;
grant all on public.daily_results to service_role;

-- Profiller: kullanıcı kendi profilini ve aynı odadaki rakibini görebilir.
revoke all on public.profiles from anon;
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;

create policy profiles_select_own
  on public.profiles for select
  to authenticated
  using (auth.uid() = id);

create or replace function public.can_view_profile(p_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select p_id = auth.uid() or exists (
    select 1 from public.rooms r
    where (r.player1_id = auth.uid()::text and r.player2_id = p_id::text)
       or (r.player2_id = auth.uid()::text and r.player1_id = p_id::text)
  );
$$;

revoke all on function public.can_view_profile(uuid) from public;
grant execute on function public.can_view_profile(uuid) to authenticated;

create policy profiles_select_coplayer
  on public.profiles for select
  to authenticated
  using (public.can_view_profile(id));

create policy profiles_insert_own
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

create policy profiles_update_own
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Leaderboard görünümleri herkese açık (sadece özet alanlar).
grant select on public.leaderboard_duel to anon, authenticated;
grant select on public.leaderboard_daily to anon, authenticated;

-- Oyun fonksiyonları yalnızca service_role tarafından çağrılabilir.
revoke all on function public.create_room(text, text, text) from public, anon, authenticated;
revoke all on function public.join_room(text, text, text) from public, anon, authenticated;
revoke all on function public.submit_word(uuid, text, text) from public, anon, authenticated;
revoke all on function public.begin_guess(uuid, text, text) from public, anon, authenticated;
revoke all on function public.commit_guess(uuid, text, text, text) from public, anon, authenticated;
revoke all on function public.claim_timeout(uuid, text) from public, anon, authenticated;
revoke all on function public.leave_room(uuid, text) from public, anon, authenticated;
revoke all on function public.request_rematch(uuid, text) from public, anon, authenticated;
revoke all on function public.append_daily_guess(text, uuid, date, text, text, text, boolean) from public, anon, authenticated;
revoke all on function public.finish_match(uuid, text) from public, anon, authenticated;

grant execute on function public.create_room(text, text, text) to service_role;
grant execute on function public.join_room(text, text, text) to service_role;
grant execute on function public.submit_word(uuid, text, text) to service_role;
grant execute on function public.begin_guess(uuid, text, text) to service_role;
grant execute on function public.commit_guess(uuid, text, text, text) to service_role;
grant execute on function public.claim_timeout(uuid, text) to service_role;
grant execute on function public.leave_room(uuid, text) to service_role;
grant execute on function public.request_rematch(uuid, text) to service_role;
grant execute on function public.append_daily_guess(text, uuid, date, text, text, text, boolean) to service_role;
grant execute on function public.finish_match(uuid, text) to service_role;

-- PostgREST şema önbelleğini yenile
notify pgrst, 'reload schema';
