-- Avatar sahipliği (ücretli avatarlar). Ücretsiz avatarlar katalogdadır, DB kaydı gerekmez.
create table if not exists public.profile_avatars (
  user_id uuid not null references auth.users(id) on delete cascade,
  avatar_id text not null check (char_length(trim(avatar_id)) between 1 and 64),
  unlocked_at timestamptz not null default now(),
  primary key (user_id, avatar_id)
);

alter table public.profile_avatars enable row level security;
revoke all on public.profile_avatars from anon, authenticated;
grant all on public.profile_avatars to service_role;

create or replace function public.buy_avatar(
  p_user_id uuid,
  p_avatar_id text,
  p_avatar_src text,
  p_cost int
)
returns table (gold int, shields int, avatar_url text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_gold int := 0;
  v_shields int := 0;
  v_rows int := 0;
  v_ref text;
begin
  if p_cost is null or p_cost <= 0 then
    raise exception 'INVALID_COST';
  end if;
  if p_avatar_id is null or char_length(trim(p_avatar_id)) = 0 then
    raise exception 'INVALID_AVATAR';
  end if;

  v_ref := 'shop:avatar:' || p_avatar_id || ':' || p_user_id::text;

  insert into public.wallets (user_id)
  values (p_user_id)
  on conflict (user_id) do nothing;

  if exists (select 1 from public.profile_avatars pa where pa.user_id = p_user_id and pa.avatar_id = p_avatar_id) then
    update public.profiles set avatar_url = p_avatar_src, updated_at = now() where id = p_user_id;
    return query
      select w.gold, w.shields, p_avatar_src
      from public.wallets w
      where w.user_id = p_user_id;
    return;
  end if;

  update public.wallets w
  set gold = w.gold - p_cost,
      updated_at = now()
  where w.user_id = p_user_id
    and w.gold >= p_cost
  returning w.gold, w.shields into v_gold, v_shields;
  get diagnostics v_rows = row_count;

  if v_rows = 0 then
    if exists (select 1 from public.profile_avatars pa where pa.user_id = p_user_id and pa.avatar_id = p_avatar_id) then
      select w.gold, w.shields into v_gold, v_shields from public.wallets w where w.user_id = p_user_id;
      update public.profiles set avatar_url = p_avatar_src, updated_at = now() where id = p_user_id;
      return query select v_gold, v_shields, p_avatar_src;
      return;
    end if;
    raise exception 'INSUFFICIENT_GOLD';
  end if;

  insert into public.profile_avatars (user_id, avatar_id)
  values (p_user_id, p_avatar_id)
  on conflict (user_id, avatar_id) do nothing;

  insert into public.coin_ledger (user_id, gold_delta, shield_delta, reason, ref)
  values (p_user_id, -p_cost, 0, 'shop:avatar', v_ref)
  on conflict (ref) do nothing;

  insert into public.profiles (id, display_name, avatar_url)
  values (p_user_id, 'Oyuncu', p_avatar_src)
  on conflict (id) do update
    set avatar_url = excluded.avatar_url,
        updated_at = now();

  return query select v_gold, v_shields, p_avatar_src;
end;
$$;

revoke all on function public.buy_avatar(uuid, text, text, int) from public, anon, authenticated;
grant execute on function public.buy_avatar(uuid, text, text, int) to service_role;
