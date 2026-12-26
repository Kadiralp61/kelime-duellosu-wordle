-- ============================================================================
-- Kelimeris - Gunluk Sans Carki
--
-- src/lib/wheel.functions.ts bu tabloyu ve RPC'yi kullaniyor, ancak semalari
-- depoda yoktu. Tekrar calistirilabilir; var olan cevirme kayitlarini silmez.
-- Odul secimi sunucuda yapilir, gunde tek hak birincil anahtarla korunur.
-- ============================================================================

create table if not exists public.daily_wheel_spins (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  reward_key text not null,
  reward_label text not null,
  gold_delta int not null default 0 check (gold_delta >= 0),
  shield_delta int not null default 0 check (shield_delta >= 0),
  xp_delta int not null default 0 check (xp_delta >= 0),
  created_at timestamptz not null default now(),
  primary key (user_id, day)
);

alter table public.daily_wheel_spins enable row level security;
revoke all on public.daily_wheel_spins from anon, authenticated;
grant all on public.daily_wheel_spins to service_role;

-- Elle eklenmis farkli imzali bir surum varsa kaldir (PostgREST belirsizligi olmasin).
do $$
declare
  f regprocedure;
begin
  for f in
    select p.oid::regprocedure
    from pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.proname = 'spin_daily_wheel'
  loop
    execute format('drop function %s', f);
  end loop;
end;
$$;

create function public.spin_daily_wheel(
  p_user_id uuid,
  p_day date,
  p_reward_key text,
  p_reward_label text,
  p_gold int,
  p_shields int,
  p_xp int
)
returns table (
  already_spun boolean,
  reward_key text,
  reward_label text,
  gold_delta int,
  shield_delta int,
  xp_delta int,
  gold int,
  shields int,
  total_xp int,
  level int
)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_spin public.daily_wheel_spins%rowtype;
  v_already boolean := false;
  v_ref text;
begin
  if p_user_id is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  perform public.ensure_wallet(p_user_id);

  -- Cakisma kosulu sutunlara gore: elle kurulmus tabloda kisit adi farkli olabilir.
  insert into public.daily_wheel_spins
    (user_id, day, reward_key, reward_label, gold_delta, shield_delta, xp_delta)
  values
    (p_user_id, p_day, p_reward_key, p_reward_label, p_gold, p_shields, p_xp)
  on conflict (user_id, day) do nothing
  returning * into v_spin;

  if not found then
    v_already := true;
    select * into v_spin
    from public.daily_wheel_spins s
    where s.user_id = p_user_id and s.day = p_day;
  else
    v_ref := 'wheel:' || p_user_id::text || ':' || p_day::text;
    perform public.credit_wallet(p_user_id, p_gold, p_shields, 'wheel:spin', v_ref);
    perform public.award_profile_xp(p_user_id, p_xp, 'wheel:spin', v_ref);
  end if;

  return query
    select
      v_already,
      v_spin.reward_key,
      v_spin.reward_label,
      v_spin.gold_delta,
      v_spin.shield_delta,
      v_spin.xp_delta,
      coalesce(w.gold, 0),
      coalesce(w.shields, 0),
      coalesce(p.xp, 0),
      coalesce(p.level, 1)
    from public.wallets w
    left join public.profiles p on p.id = w.user_id
    where w.user_id = p_user_id;
end;
$$;

revoke all on function public.spin_daily_wheel(uuid, date, text, text, int, int, int) from public, anon, authenticated;
grant execute on function public.spin_daily_wheel(uuid, date, text, text, int, int, int) to service_role;

notify pgrst, 'reload schema';
