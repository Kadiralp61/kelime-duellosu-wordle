-- ============================================================================
-- Kelime Duellosu - canli sema duzeltmeleri
--
-- 1) room_secrets / daily_results kelime kontrolu: Turkce harfler kod noktasi
--    tabanli (U&'...') tanimlandi. SQL Editor'e yapistirirken bozulma olmaz.
--    Onceki tanimda 'I' (U+0130) gibi harfler bozuldugu icin gecerli Turkce
--    kelimeler "check constraint" hatasi veriyordu.
-- 2) begin_guess: cikti parametresi `player_num` ile `guesses.player_num`
--    sutunu cakisiyordu ("column reference is ambiguous"). Her tahmin
--    denemesinde hata olusuyordu. Cakisma giderildi.
--
-- Veri silmez, tek seferlik calistirilabilir.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1) Kelime kontrol kisitlarini yeniden kur
-- ---------------------------------------------------------------------------
alter table public.room_secrets drop constraint if exists room_secrets_player1_word_check;
alter table public.room_secrets drop constraint if exists room_secrets_player2_word_check;
alter table public.daily_results drop constraint if exists daily_results_target_check;

alter table public.room_secrets
  add constraint room_secrets_player1_word_check
  check (player1_word is null or player1_word ~ U&'^[A-Z\00C7\011E\0130\00D6\015E\00DC]{5}$');

alter table public.room_secrets
  add constraint room_secrets_player2_word_check
  check (player2_word is null or player2_word ~ U&'^[A-Z\00C7\011E\0130\00D6\015E\00DC]{5}$');

alter table public.daily_results
  add constraint daily_results_target_check
  check (target ~ U&'^[A-Z\00C7\011E\0130\00D6\015E\00DC]{5}$');

-- ---------------------------------------------------------------------------
-- 2) begin_guess: parametre/sutun cakismasini gider
-- ---------------------------------------------------------------------------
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

    -- Rakip tahmin hakki tukendiyse sure dolsa bile sira sahibi devam edebilir.
    if v_opp_count < 6 then
      raise exception 'TURN_EXPIRED';
    end if;
  end if;

  select count(*) into v_count
  from public.guesses g
  where g.room_id = p_room_id and g.player_num = v_me;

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

-- ---------------------------------------------------------------------------
-- Dogrulama ciktisi
-- ---------------------------------------------------------------------------
select conname, pg_get_constraintdef(oid) as tanim
from pg_constraint
where conname in (
  'room_secrets_player1_word_check',
  'room_secrets_player2_word_check',
  'daily_results_target_check'
)
order by conname;
