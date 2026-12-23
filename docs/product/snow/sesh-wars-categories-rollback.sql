-- Rollback for 20261225000000_passport_snow_sesh_wars.sql. Removes any
-- style / rookie / race entries first, then restores the 20261224 rules.
DELETE FROM public.passport_snow_sesh_entries WHERE mode IN ('style', 'rookie', 'race');
ALTER TABLE public.passport_snow_sesh_entries
  DROP CONSTRAINT IF EXISTS passport_snow_sesh_entries_mode_check,
  DROP CONSTRAINT IF EXISTS passport_snow_sesh_entries_n_check;
ALTER TABLE public.passport_snow_sesh_entries
  ADD CONSTRAINT passport_snow_sesh_entries_mode_check CHECK (mode IN (
    'video', 'photo', 'vertical', 'explore', 'outfit', 'trivia', 'bingo',
    'landmark', 'apres', 'custom')),
  ADD CONSTRAINT passport_snow_sesh_entries_n_check CHECK (n IS NULL OR n BETWEEN 0 AND 3000);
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
  if e.kind not in ('photo', 'video', 'text') or e.mode in ('trivia', 'bingo', 'explore', 'vertical') then
    raise exception 'that is not voted on' using errcode = '23514';
  end if;
  new.grp := e.d::text || '|' || case when e.mode = 'custom' then 'custom:' || e.challenge_id else e.mode end;
  return new;
end $$;
