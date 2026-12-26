-- ============================================================================
-- Kaçırılan Günlük Kelime günlerinde Seri Kalkanı otomatik kullanımı
--
-- Mevcut consume_streak_shield yalnızca 6. tahminde kaybedilen gün tetiklenir.
-- Bir gün hiç oynanmadığında daily_results satırı oluşmadığı için kalkan
-- harcanmıyor ve seri kırılıyordu. Bu fonksiyon, Türkiye günü bazında aktif
-- serinin hemen öncesindeki kesintisiz kaçırılan günleri tespit eder ve
-- yeterli kalkan varsa atomik olarak kalkan(ları) düşüp shield_used=true
-- satırları ekleyerek seriyi köprüler.
--
-- Mevcut tablo/sütun adları değişmez; yalnızca yeni RPC ekler.
-- Tek seferlik / tekrar çalıştırılabilir (create or replace).
-- ============================================================================

create or replace function public.ensure_missed_daily_shields(
  p_user_id uuid,
  p_player_key text,
  p_today date,
  p_target text
)
returns table (shields_consumed int, protected_days date[])
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_shields int;
  v_row public.daily_results%rowtype;
  v_cursor date;
  v_limit date;
  v_allow_gap boolean := true;
  v_has_win boolean := false;
  v_missed date[] := '{}';
  v_need int;
  v_day date;
  v_ref text;
  v_used int := 0;
  v_days date[] := '{}';
begin
  insert into public.wallets (user_id)
  values (p_user_id)
  on conflict (user_id) do nothing;

  -- Aynı kullanıcı için eşzamanlı çağrıları serileştir.
  select w.shields into v_shields
  from public.wallets w
  where w.user_id = p_user_id
  for update;

  if coalesce(v_shields, 0) <= 0 then
    return query select 0, '{}'::date[]; return;
  end if;

  -- Bugünün sonucu kalkanlı/kazanılmışsa seri bugünden, değilse dünden başlar.
  select * into v_row
  from public.daily_results d
  where d.player_key = p_player_key and d.day = p_today;

  if found and not (v_row.won or v_row.shield_used) then
    -- Bugün kalkanısız kaybedildiyse seri zaten kırıldı.
    return query select 0, '{}'::date[]; return;
  end if;

  if found then
    v_has_win := v_row.won;
  end if;

  v_cursor := p_today - 1;
  v_limit := greatest(p_today - 120, date '2000-01-01');

  -- computeDailyStats ile aynı mantıkta geriye yürü:
  -- kazanılan/kalkanlı günler seriyi sürdürür, kalkanısız kayıp durdurur.
  -- Boşluk yalnızca serinin hemen öncesinde (daha önce bir kazanma görmeden)
  -- başlayabilir; eski boşluklar için kalkan yakılmaz.
  while v_cursor >= v_limit loop
    select * into v_row
    from public.daily_results d
    where d.player_key = p_player_key and d.day = v_cursor;

    if not found then
      if v_allow_gap then
        v_missed := array_append(v_missed, v_cursor);
      else
        exit;
      end if;
    elsif v_row.won or v_row.shield_used then
      if v_row.won then
        v_has_win := true;
      end if;
      if coalesce(array_length(v_missed, 1), 0) > 0 then
        -- Boşluk daha eski bir seriye köprülendi; daha geriye gitme.
        exit;
      end if;
      v_allow_gap := false;
    else
      exit;
    end if;

    v_cursor := v_cursor - 1;
  end loop;

  v_need := coalesce(array_length(v_missed, 1), 0);

  -- Korunacak bir seri yoksa veya tüm boşluğu karşılayacak kalkan yoksa
  -- hiç kalkan harcama (kısmi köprü seriyi kurtarmaz).
  if not v_has_win or v_need = 0 or v_shields < v_need then
    return query select 0, '{}'::date[]; return;
  end if;

  foreach v_day in array v_missed loop
    v_ref := 'daily-shield:' || p_user_id::text || ':' || v_day::text;

    if exists (select 1 from public.coin_ledger l where l.ref = v_ref) then
      continue;
    end if;

    insert into public.daily_results
      (player_key, user_id, day, target, guesses, won, attempts, shield_used)
    values
      (p_player_key, p_user_id, v_day, p_target, '[]'::jsonb, false, 0, true)
    on conflict (player_key, day) do nothing;

    update public.wallets w
    set shields = w.shields - 1,
        updated_at = now()
    where w.user_id = p_user_id and w.shields > 0;

    if found then
      insert into public.coin_ledger (user_id, gold_delta, shield_delta, reason, ref)
      values (p_user_id, 0, -1, 'daily:shield_used', v_ref)
      on conflict (ref) do nothing;

      v_used := v_used + 1;
      v_days := array_append(v_days, v_day);
    end if;
  end loop;

  return query select v_used, v_days;
end;
$$;

revoke all on function public.ensure_missed_daily_shields(uuid, text, date, text) from public, anon, authenticated;
grant execute on function public.ensure_missed_daily_shields(uuid, text, date, text) to service_role;
