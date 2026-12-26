-- Sesh Wars categories (M2267): Style, Rookie progression and sanctioned Race
-- entries on a crew's shared snow day.
--
-- ADDITIVE / WIDENING ONLY. Requires 20261224000000_passport_snow_sesh.sql.
-- It widens three rules and changes no row:
--   * mode accepts 'style', 'rookie', 'race'
--   * n accepts 0..180000 (a race time in hundredths of a second; vertical is
--     still capped at 3,000 m by the app and by the check below)
--   * the ballot guard also refuses votes on 'rookie' and 'race' entries
--     ('style' is voted on, like photo and outfit)
-- Without this migration a shared day works as before and refuses the three
-- new modes with the "warming up" sentence; one-phone days are unaffected.
--
-- HOW TO APPLY: paste into the Supabase SQL editor of the Passport project,
-- after the 20261224 migration. Rollback: docs/product/snow/sesh-wars-categories-rollback.sql.

DO $$
DECLARE c record;
BEGIN
  FOR c IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'public.passport_snow_sesh_entries'::regclass
      AND contype = 'c'
      AND (pg_get_constraintdef(oid) ILIKE '%mode = ANY%'
        OR pg_get_constraintdef(oid) ILIKE '%mode IN%'
        OR pg_get_constraintdef(oid) ILIKE '%n >= 0%')
  LOOP
    EXECUTE format('ALTER TABLE public.passport_snow_sesh_entries DROP CONSTRAINT %I', c.conname);
  END LOOP;
END $$;

ALTER TABLE public.passport_snow_sesh_entries
  ADD CONSTRAINT passport_snow_sesh_entries_mode_check CHECK (mode IN (
    'video', 'photo', 'vertical', 'explore', 'outfit', 'trivia', 'bingo',
    'landmark', 'apres', 'custom', 'style', 'rookie', 'race')),
  ADD CONSTRAINT passport_snow_sesh_entries_n_check CHECK (
    n IS NULL
    OR (mode = 'race' AND n BETWEEN 500 AND 180000)
    OR (mode <> 'race' AND n BETWEEN 0 AND 3000));

CREATE OR REPLACE FUNCTION public.passport_snow_sesh_ballot_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
declare
  e record;
begin
  select * into e from passport_snow_sesh_entries where id = new.entry_id;
  if not found or e.adventure_id <> new.adventure_id then
    raise exception 'no such entry' using errcode = '23514';
  end if;
  if e.user_id = new.user_id then
    raise exception 'not your own entry' using errcode = '23514';
  end if;
  if e.kind not in ('photo', 'video', 'text')
     or e.mode in ('trivia', 'bingo', 'explore', 'vertical', 'rookie', 'race') then
    raise exception 'that is not voted on' using errcode = '23514';
  end if;
  new.grp := e.d::text || '|' || case when e.mode = 'custom' then 'custom:' || e.challenge_id else e.mode end;
  return new;
end $$;
