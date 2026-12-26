-- ============================================================================
-- Kelimeris - Profil ilerlemesini istemciye kapat + maraton gun sutunu
--
-- Tekrar calistirilabilir, mevcut veriyi silmez.
--
-- 1) profiles tablosunda authenticated rolunun INSERT/UPDATE yetkisi vardi.
--    20261225120000 ile xp, level, story_stage, story_stars ve trophies de bu
--    tabloya eklendigi icin oyuncu kendi satirini REST uzerinden degistirip
--    seviyesini yukseltebiliyordu. Uygulama profile yalnizca service_role ile
--    yazar, bu yuzden yazma yetkisi tamamen kaldirilir. Okuma aynen kalir.
--
-- 2) 20261225120000 icindeki submit_marathon_run, marathon_runs.day sutununu
--    doldurmuyor. Sutun NOT NULL oldugu icin her maraton kaydi hata veriyordu.
--    Varsayilan deger (Istanbul gunu) bunu duzeltir.
-- ============================================================================

revoke insert, update, delete, truncate on public.profiles from anon, authenticated;

drop policy if exists profiles_insert_own on public.profiles;
drop policy if exists profiles_update_own on public.profiles;

alter table public.marathon_runs
  alter column day set default ((now() at time zone 'Europe/Istanbul')::date);

notify pgrst, 'reload schema';
