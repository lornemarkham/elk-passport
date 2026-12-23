-- Sesh Wars, the whole mountain (M2266): a crew's friendly day-long
-- competition on a shared snow day. Entries (a photo, a clip's still frame, a
-- line, a vertical figure, a tick, a trivia answer) and the crew's ballots.
--
-- ADDITIVE ONLY. Requires 20261103000000_passport_snow.sql (the snow day, its
-- membership test and its flood-limit trigger function). Nothing is altered
-- except passport_snow_member_gone, which gains two deletes. Without this
-- migration a shared day still works exactly as before; the crew-sesh panel
-- says "shared scoring is warming up" and the one-phone sesh is unaffected.
--
-- WHAT THIS DECIDES
--   * Scores are never stored: they are derived on read from entries and
--     ballots, so removing an entry corrects the table with no drift.
--   * One ballot per person per voting group per day, no vote for your own
--     entry, and only photo / video / outfit style entries are voted on:
--     enforced here, not only in the app.
--   * Nothing here holds a location, a speed or a time of day. A vertical
--     figure is capped at 3,000 m and a day is a calendar date the phone
--     chose.
--   * Photos are base64 raster text (jpeg, png, webp), at most 700,000
--     characters, served to members only by the existing photo route.
--   * A video entry stores a still frame only. The clip itself stays on the
--     phone that filmed it until the Sesh Wars storage plan (ADR 019) lands.
--   * Members read; you write as yourself; you delete your own entry, the
--     owner deletes any. When a membership goes, the person's entries and
--     ballots go with it.
--
-- HOW TO APPLY: paste into the Supabase SQL editor of the Passport project
-- (not `supabase db push`; see 20261103000000_passport_snow.sql). Rollback:
-- docs/product/snow/sesh-crew-rollback.sql.

CREATE TABLE IF NOT EXISTS public.passport_snow_sesh_entries (
  id uuid PRIMARY KEY,
  adventure_id text NOT NULL REFERENCES public.passport_adventures(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  mode text NOT NULL CHECK (mode IN (
    'video', 'photo', 'vertical', 'explore', 'outfit', 'trivia', 'bingo',
    'landmark', 'apres', 'custom')),
  challenge_id text NOT NULL CHECK (challenge_id ~ '^[A-Za-z0-9_:.-]{1,64}$'),
  d date NOT NULL,
  kind text NOT NULL CHECK (kind IN ('photo', 'video', 'text', 'count', 'tick', 'pick')),
  body text CHECK (body IS NULL OR char_length(body) <= 140),
  n integer CHECK (n IS NULL OR n BETWEEN 0 AND 3000),
  pick smallint CHECK (pick IS NULL OR pick BETWEEN 0 AND 3),
  clip boolean NOT NULL DEFAULT false,
  photo text CHECK (photo IS NULL OR (
    char_length(photo) <= 700000
    AND photo ~ '^data:image/(jpeg|png|webp);base64,')),
  has_photo boolean GENERATED ALWAYS AS (photo IS NOT NULL) STORED,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((kind IN ('photo', 'video')) = (photo IS NOT NULL)),
  CHECK (kind <> 'count' OR n IS NOT NULL),
  CHECK (kind <> 'pick' OR pick IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS passport_snow_sesh_entries_by_day
  ON public.passport_snow_sesh_entries (adventure_id, d, created_at);

-- A ballot copies its group (`d|mode`, or `d|custom:<id>`) from the entry it
-- is for, so "one pick per person per group per day" is a unique index.
CREATE TABLE IF NOT EXISTS public.passport_snow_sesh_ballots (
  entry_id uuid NOT NULL REFERENCES public.passport_snow_sesh_entries(id) ON DELETE CASCADE,
  adventure_id text NOT NULL REFERENCES public.passport_adventures(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  grp text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (entry_id, user_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS passport_snow_sesh_ballots_one_per_group
  ON public.passport_snow_sesh_ballots (adventure_id, user_id, grp);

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
  delete from passport_snow_sesh_ballots where adventure_id = old.adventure_id and user_id = old.user_id;
  delete from passport_snow_sesh_entries where adventure_id = old.adventure_id and user_id = old.user_id;
  if exists (select 1 from passport_adventures a
             where a.id = old.adventure_id and a.kind = 'snow-day') then
    delete from passport_adventure_moments
      where adventure_id = old.adventure_id and user_id = old.user_id;
    delete from passport_adventure_notice_acks
      where adventure_id = old.adventure_id and user_id = old.user_id;
  end if;
  return old;
end $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'passport_snow_sesh_entries_cap') THEN
    CREATE TRIGGER passport_snow_sesh_entries_cap BEFORE INSERT ON public.passport_snow_sesh_entries
      FOR EACH ROW EXECUTE FUNCTION public.passport_snow_cap(400, 40);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'passport_snow_sesh_ballots_cap') THEN
    CREATE TRIGGER passport_snow_sesh_ballots_cap BEFORE INSERT ON public.passport_snow_sesh_ballots
      FOR EACH ROW EXECUTE FUNCTION public.passport_snow_cap(2000, 60);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'passport_snow_sesh_ballots_guard') THEN
    CREATE TRIGGER passport_snow_sesh_ballots_guard BEFORE INSERT ON public.passport_snow_sesh_ballots
      FOR EACH ROW EXECUTE FUNCTION public.passport_snow_sesh_ballot_guard();
  END IF;
END $$;

ALTER TABLE public.passport_snow_sesh_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.passport_snow_sesh_ballots ENABLE ROW LEVEL SECURITY;
-- Production has no default grants: say what is allowed, and only that.
REVOKE ALL ON public.passport_snow_sesh_entries, public.passport_snow_sesh_ballots
  FROM anon, authenticated, public;
GRANT SELECT, INSERT, DELETE ON public.passport_snow_sesh_entries TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.passport_snow_sesh_ballots TO authenticated;
REVOKE ALL ON FUNCTION public.passport_snow_sesh_ballot_guard() FROM anon, public, authenticated;

DROP POLICY IF EXISTS passport_snow_sesh_entries_member_read ON public.passport_snow_sesh_entries;
CREATE POLICY passport_snow_sesh_entries_member_read ON public.passport_snow_sesh_entries
  FOR SELECT TO authenticated USING (passport_is_snow_member(adventure_id));
DROP POLICY IF EXISTS passport_snow_sesh_entries_own_insert ON public.passport_snow_sesh_entries;
CREATE POLICY passport_snow_sesh_entries_own_insert ON public.passport_snow_sesh_entries
  FOR INSERT TO authenticated WITH CHECK (
    user_id = auth.uid() AND passport_is_snow_member(adventure_id));
DROP POLICY IF EXISTS passport_snow_sesh_entries_remove ON public.passport_snow_sesh_entries;
CREATE POLICY passport_snow_sesh_entries_remove ON public.passport_snow_sesh_entries
  FOR DELETE TO authenticated USING (
    passport_is_snow_member(adventure_id)
    AND (user_id = auth.uid() OR passport_is_snow_owner(adventure_id)));

DROP POLICY IF EXISTS passport_snow_sesh_ballots_member_read ON public.passport_snow_sesh_ballots;
CREATE POLICY passport_snow_sesh_ballots_member_read ON public.passport_snow_sesh_ballots
  FOR SELECT TO authenticated USING (passport_is_snow_member(adventure_id));
DROP POLICY IF EXISTS passport_snow_sesh_ballots_own_insert ON public.passport_snow_sesh_ballots;
CREATE POLICY passport_snow_sesh_ballots_own_insert ON public.passport_snow_sesh_ballots
  FOR INSERT TO authenticated WITH CHECK (
    user_id = auth.uid() AND passport_is_snow_member(adventure_id));
DROP POLICY IF EXISTS passport_snow_sesh_ballots_own_delete ON public.passport_snow_sesh_ballots;
CREATE POLICY passport_snow_sesh_ballots_own_delete ON public.passport_snow_sesh_ballots
  FOR DELETE TO authenticated USING (user_id = auth.uid());

NOTIFY pgrst, 'reload schema';
