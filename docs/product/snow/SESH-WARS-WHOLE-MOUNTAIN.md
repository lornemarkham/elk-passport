# Sesh Wars: the whole mountain (M2266)

**Brief:** extend Sesh Wars beyond terrain-park competitions to ordinary
skiers, boarders, families and groups of friends at every mountain, with
private crews, invite links, custom challenges, photo/video submissions, crew
voting, points, daily leaderboards, a shared recap, weak-signal support and
opt-in private location. Integrate with Snow Day, SilverStar, Big White and
Winter Park. Extend, don't fork.

## Where it lives, and why

It is a **tab of a Snow Day** ("Sesh Wars", between Challenges and On the
hill), not a second app. A crew sesh _is_ a snow day: the members, the invite
link (24 people, two weeks, revocable), the host, the photos, the crew chat and
the opt-in location sharing (ADR 015) already exist and are live. Sesh Wars
adds the competition to them. The park competition at `/snow/sesh-wars` is
untouched and now carries a door to this ("Not a park rider? Start a crew
sesh").

Doors: every mountain page (SilverStar, Big White, Winter Park share one
template) gets "Whole mountain: start a crew sesh" →
`/snow/new?mountain=<id>&sesh=1` → the new day opens on the Sesh Wars tab.
`/snow/sesh-wars/*` shows the same door in its layout (so it is on the
"warming up" page too, which is what production shows today).

## The ten ways to play (`src/domain/snow/sesh/crew.ts`)

| Mode                 | Entry                          | Judged by                          | Anyone can play |
| -------------------- | ------------------------------ | ---------------------------------- | --------------- |
| Funniest video       | clip (a still frame is shared) | crew vote                          | yes             |
| Best mountain photo  | photo                          | crew vote                          | yes             |
| Most vertical        | metres, capped at 3,000        | flat points, listed                | skiers/riders   |
| Mountain exploration | tick list (8 places)           | self, capped                       | yes             |
| Best outfit          | photo                          | crew vote                          | yes             |
| Chairlift trivia     | 5 questions a day, 15 in bank  | the answer                         | yes             |
| Mountain bingo       | one 5×5 card per crew, per day | ticks, lines, full card            | yes             |
| Mystery landmarks    | photo from a clue              | crew vote                          | yes             |
| Après challenges     | photo or a few words           | crew vote                          | yes             |
| Crew challenges      | photo or words, crew-written   | crew vote (Snow Day's text filter) | yes             |

**Scoring is derived on read, never stored** (same principle as Snow Day's
table): 5 per entry (trivia 5 right / 1 for trying), +1 per vote received (max
5 per entry), +10 for winning a voted group on a day (needs two entries and a
vote; ties share), exploration +4 each (max 8/day), bingo +1/square +10/line
+25/card, vertical 5–15. Votes: one pick per person per voting group per day,
never your own. Daily leaderboard has a day selector and "All days".

## What it will not reward

No timer, no speed field, no "fastest", no rank by pace. Captions and crew
challenges are checked for speed/racing words (`checkSeshText`, plus Snow
Day's stricter `checkChallengeText` for crew challenges) and refuse with a
sentence. Vertical is the only reported number: capped at 3,000 m, pays 5–15
flat, with a "pace yourself, tired legs get hurt" line. Every mode carries a
safety line. The speed rule is printed on the tab: _Sesh Wars never times or
ranks speed on a public run. Racing belongs on a sanctioned, resort-run course
with its own timing and rules._ **Speed competitions are not built at all**
(reserved for sanctioned courses, which would be a separate, resort-partnered
feature).

## Before, during and after

- **Before arriving:** the host shares the invite link (Crew tab); friends join
  with their level; before the day's date the tab says "you're early", and
  outfits, après, photos, video and crew challenges can be set up; tick, trivia,
  bingo and vertical open on the day.
- **During:** each entry is stamped with the phone's own date, so a late sync
  lands on the right day's table.
- **After:** the **Sesh Wars recap** (table, each winner's picture, bingo,
  trivia) shows in the tab and in Memories, and the share text (`recapText`)
  carries the table and winners.

## Weak connectivity

A shared day keeps working in a dead zone:

- the last view of the day is cached on the phone and opens with no signal;
- sesh entries, votes, removals, challenge ticks and similar "set" changes that
  fail on the network go to an **outbox** (localStorage), stay visible,
  say "Saved on your phone", and are sent in order when signal returns (the
  `online` event or the next poll). An entry carries a client-made UUID, so a
  retry is idempotent;
- changes that are not safe to repeat (chat, adding options) still say they
  didn't reach the crew;
- a one-phone day (no account) is all local and always worked offline.
- The tab shows "N waiting for signal".

## Privacy

- Nothing in the crew sesh reads or stores a location. Mystery landmarks are
  found by clue, not GPS. Existing crew location sharing (ADR 015) is unchanged:
  opt-in, temporary, mutual.
- Members-only reads, writes as yourself (row-level security), user ids never
  leave the server; leaving a crew deletes your entries and ballots.
- A video's clip is **not uploaded** (see limits); only a still frame is.

## Persistence

- One-phone day: localStorage, complete today.
- Shared day: `supabase/migrations/20261224000000_passport_snow_sesh.sql`
  (additive; two tables, RLS, ballot guard trigger enforcing one pick per
  group/day and no self-vote, flood caps, member-gone cleanup). **Not applied
  to production by this mission** (owner pastes into the Passport Supabase SQL
  editor, as with the snow migration; rollback in `sesh-crew-rollback.sql`).
  Until then a shared day loads and works as before, and the Sesh tab says
  "Shared scoring is warming up" and refuses entries with that sentence
  (`seshReady` probe on every read).

## Limits and open questions (not resolved silently)

1. **Doctrine §14 "elaborate social games"** remains the owner's open call
   (SESH-WARS.md §9.1). This is a bigger social competition on the same
   authority as the 2026-11-10 brief; recorded, not resolved.
2. **Video:** no clip storage on a snow day (ADR 019 proposed, Storage plan
   undecided). Funniest video accepts a clip, shares a still frame, and says
   the clip stays on the phone.
3. Mountain-specific trivia and landmark clues are not written: no verified
   source was read for them in this mission, so trivia stays general plus three
   region facts (BC, Colorado, Whistler 2010) and landmarks are generic hunts.
   Atlas-sourced landmark clues are a follow-up.
4. Age model for younger riders is Snow Day's (a crew is invitation-only);
   the park competition's 13–17 protections are unchanged and separate.
5. No push notifications; the tab polls every 5 s while visible.
