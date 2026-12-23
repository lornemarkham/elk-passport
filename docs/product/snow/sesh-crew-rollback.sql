-- Rolls back 20261224000000_passport_snow_sesh.sql. Deletes every crew-sesh
-- entry and ballot (derived scores go with them). Shared days are unaffected.
-- The membership trigger function is put back FIRST: it deletes from the
-- tables below, so it must stop doing so before they go.
CREATE OR REPLACE FUNCTION public.passport_snow_member_gone()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
begin
  delete from passport_snow_people      where adventure_id = old.adventure_id and user_id = old.user_id;
  delete from passport_snow_votes       where adventure_id = old.adventure_id and user_id = old.user_id;
  delete from passport_snow_completions where adventure_id = old.adventure_id and user_id = old.user_id;
  delete from passport_snow_guesses     where adventure_id = old.adventure_id and user_id = old.user_id;
  delete from passport_snow_checkins    where adventure_id = old.adventure_id and user_id = old.user_id;
  delete from passport_snow_packed      where adventure_id = old.adventure_id and user_id = old.user_id;
  delete from passport_snow_idea_votes  where adventure_id = old.adventure_id and user_id = old.user_id;
  if exists (select 1 from passport_adventures a
             where a.id = old.adventure_id and a.kind = 'snow-day') then
    delete from passport_adventure_moments
      where adventure_id = old.adventure_id and user_id = old.user_id;
    delete from passport_adventure_notice_acks
      where adventure_id = old.adventure_id and user_id = old.user_id;
  end if;
  return old;
end $$;
DROP TABLE IF EXISTS public.passport_snow_sesh_ballots;
DROP TABLE IF EXISTS public.passport_snow_sesh_entries;
DROP FUNCTION IF EXISTS public.passport_snow_sesh_ballot_guard();
NOTIFY pgrst, 'reload schema';
