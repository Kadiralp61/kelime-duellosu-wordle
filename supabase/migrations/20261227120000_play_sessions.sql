-- ============================================================================
-- Kelimeris - Hikaye ve maraton icin sunucu tarafli oyun oturumlari
--
-- Onceden tarayici "kazandim" veya "15 asama gectim" bildiriyor, sunucu bunu
-- kabul ediyordu. Artik hedef kelime ve tahminler burada tutulur; kazanma,
-- tahmin sayisi, sure ve gecilen asama veritabaninda belirlenir.
-- Tekrar calistirilabilir. Eski RPC'ler (submit_story_result,
-- submit_marathon_run) aynen kalir ve buradan cagrilir.
-- ============================================================================

create table if not exists public.play_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  mode text not null check (mode in ('story', 'marathon')),
  run_id uuid,
  stage int not null check (stage >= 1),
  target text not null check (char_length(target) between 5 and 7),
  guesses jsonb not null default '[]'::jsonb,
  attempts int not null default 0 check (attempts between 0 and 6),
  won boolean not null default false,
  finished boolean not null default false,
  deadline timestamptz,
  created_at timestamptz not null default now(),
  check ((mode = 'marathon') = (run_id is not null))
);

-- Bolum basina tek acik hikaye oturumu: yarida birakilan bolum kaldigi yerden surer.
create unique index if not exists play_sessions_story_open_idx
  on public.play_sessions (user_id, stage) where mode = 'story' and not finished;
create unique index if not exists play_sessions_marathon_stage_idx
  on public.play_sessions (user_id, run_id, stage) where mode = 'marathon';
create index if not exists play_sessions_user_idx
  on public.play_sessions (user_id, mode, stage, created_at desc);

alter table public.play_sessions enable row level security;
revoke all on public.play_sessions from anon, authenticated;
grant all on public.play_sessions to service_role;

-- Tahmini isler. Hikaye oturumu bittiyse odulu ayni islemde verir; odul
-- basarisiz olursa tahmin de geri alinir ve oyuncu tekrar deneyebilir.
create or replace function public.play_guess(
  p_user_id uuid,
  p_session_id uuid,
  p_guess text,
  p_result text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_s public.play_sessions%rowtype;
  v_won boolean;
  v_finished boolean;
  v_reward jsonb;
begin
  select * into v_s
  from public.play_sessions s
  where s.id = p_session_id and s.user_id = p_user_id
  for update;

  if not found then
    raise exception 'SESSION_NOT_FOUND';
  end if;
  if v_s.finished then
    raise exception 'SESSION_DONE';
  end if;
  if v_s.deadline is not null and v_s.deadline < now() then
    raise exception 'TIME_UP';
  end if;

  v_won := p_guess = v_s.target;
  v_finished := v_won or v_s.attempts + 1 >= 6;

  update public.play_sessions s
  set guesses = s.guesses || jsonb_build_array(jsonb_build_object('guess', p_guess, 'result', p_result)),
      attempts = s.attempts + 1,
      won = v_won,
      finished = v_finished
  where s.id = v_s.id;

  if v_finished and v_s.mode = 'story' then
    select to_jsonb(r) into v_reward
    from public.submit_story_result(p_user_id, v_s.stage, v_won, v_s.attempts + 1) r;
  end if;

  return jsonb_build_object('won', v_won, 'finished', v_finished, 'reward', v_reward);
end;
$$;

-- Kosuyu kapatir; gecilen asama sayisini oturumlardan hesaplar.
create or replace function public.finish_marathon_run(p_user_id uuid, p_run_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_passed int;
  v_total int;
  v_target text;
  v_reward jsonb;
begin
  perform 1 from public.play_sessions s
  where s.user_id = p_user_id and s.run_id = p_run_id
  for update;

  select count(*) filter (where s.won), count(*)
  into v_passed, v_total
  from public.play_sessions s
  where s.user_id = p_user_id and s.run_id = p_run_id;

  if v_total = 0 then
    raise exception 'SESSION_NOT_FOUND';
  end if;

  update public.play_sessions s
  set finished = true
  where s.user_id = p_user_id and s.run_id = p_run_id and not s.finished;

  select s.target into v_target
  from public.play_sessions s
  where s.user_id = p_user_id and s.run_id = p_run_id
  order by s.stage desc
  limit 1;

  select to_jsonb(r) into v_reward
  from public.submit_marathon_run(p_user_id, p_run_id, v_passed) r;

  -- Eski kosularin oturumlari artik gerekmez (sonuc marathon_runs'ta).
  delete from public.play_sessions s
  where s.user_id = p_user_id and s.mode = 'marathon'
    and s.created_at < now() - interval '2 days';

  return v_reward || jsonb_build_object('target', v_target);
end;
$$;

revoke all on function public.play_guess(uuid, uuid, text, text) from public, anon, authenticated;
revoke all on function public.finish_marathon_run(uuid, uuid) from public, anon, authenticated;
grant execute on function public.play_guess(uuid, uuid, text, text) to service_role;
grant execute on function public.finish_marathon_run(uuid, uuid) to service_role;

notify pgrst, 'reload schema';
