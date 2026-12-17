# SilverStar front page — Operation SilverStar (M1891)

_Owner brief "P1 — Operation SilverStar: flagship product experience", 2026-12-14.
Doctrine §10, "SilverStar's front page is the mountain's"._

> First chair. Last call. Everything in between.
> Go shred. Bring your crew. Go have a day.

## 1. What production was (audit, 2026-12-14 23:12 PT)

Read with `lodge-render` (rendered DOM + text) before any change. Screenshots and
text: `~/scratch/m1891/before/` on Metatron (not committed: they hold third-party
listing text).

| Founder feedback                                  | What the page actually did                                                                                                                                                                                                                                                                                                                                           |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| "a technical resort information dashboard"        | First screen: a headline and three buttons, then the full snow report (base, 24 h, 7 days, season, lifts, trails, the resort's morning report pasted whole, five-day forecast, 134-run terrain split, 15 map and camera links), then the season "as SilverStar published it" with 12 official links. Discovery started on screen four.                               |
| Atlas failures on the page                        | **"Eat & drink in the village — Atlas isn't answering"** while the same page's corpus read listed 147 places. The section read Atlas's `/mountains/silverstar/village?withinKm=2.5&limit=100` with a 2.5 s deadline; on production it did not answer in time (or faulted — Passport cannot tell which without Atlas's logs). The village guide's corpus read worked. |
| "Do not confuse SilverStar with its surroundings" | "Around the mountain" counted **147 lunch & cafés / 134 après / 168 events "in Atlas"** — area-wide, not the mountain — and listed Kal Tire Place and Centennial Rink in Vernon (18 km).                                                                                                                                                                             |
| Internal notes shown to visitors                  | "Atlas acquisition request: SilverStar — Atlas holds 4 …" (stale: the guide holds 45 restaurants).                                                                                                                                                                                                                                                                   |
| Disconnected                                      | No link to Date Night, Hockey, Pulse, challenges or any item's own page; no item on the page could be saved, added to a day or shared. Planning lived only on `/explore`.                                                                                                                                                                                            |
| Sesh Wars                                         | `/snow/sesh-wars` says "warming up" (its tables are not applied in production); the demo works.                                                                                                                                                                                                                                                                      |

Capabilities that existed but were not reachable from the mountain: the village
guide's day builder (`/snow/silverstar/explore`), Snow Day's safe challenge
catalogue and predictions, People's Pulse (`/labs/pulse`), Date Night, the hockey
site, Discovery's SilverStar radius (`?at=silverstar`, M1324), shared boards,
the subject page for every Atlas record (`/passport/<id>`), Say It (Labs).

## 2. What the page is now

One composition, top to bottom (`src/app/snow/silverstar/page.tsx`,
`src/components/silverstar/front/`, logic in `src/domain/silverstar/front.ts`):

1. **The mountain.** A photograph of Silver Star's summit at last light, the
   headline, and the snow in one line — new (24 h), base, lifts open, runs open
   — from Atlas's `mountain/1` reading with its age ("● Live … 8 min ago", or
   "◆ Old reading"). Bring the crew · What's on · Build my day.
2. **The moment** (`momentAt`): first chair before 10 (wake the crew, today's
   forecast line), the hill until 3, last call until 6 (après leads), tonight
   after 6 (tonight leads; on a quiet night, _"Atlas has nothing dated on the
   mountain tonight"_ and the next night it lists, as a card). It reads the
   clock only; it never says a lift is open.
3. **What's on** — today, the weekend, the next two weeks. Each series shows once
   ("Night Skiing · +N more dates"), from the guide's own stops.
4. **Eat, drink & après** — the local favourite (with its Atlas record's
   actions), then pubs, then restaurants: venues only, not dated dinners.
5. **Bring your crew** — doors into shared experiences, not SilverStar copies:
   Snow Day (plan and vote together), today's and this week's challenge from
   Snow Day's catalogue (everyone-level, safety line printed), Sesh Wars (the
   SilverStar demo; the real one when switched on), Mountain Pulse (questions →
   People's Pulse create page, filled in), Date Night (`/datenight`, with
   Passport's date-night ideas on the mountain), game night (`/hockey`; the
   village pubs named, with "Atlas doesn't say which show the game — call
   ahead"), Go analog (build the day, keep it in a link, ride), Christmas in the
   village (15 Nov – 6 Jan).
6. **Hidden gems** — village venues beyond lifts and pubs (snowshoe, skating,
   tubing, art, spa, huts, shops), a different handful each day, said to be a
   pick, not a ranking.
7. **Say it your way** — a sentence box that asks Discovery at SilverStar
   (`/discovery?at=silverstar&ask=…`), so the shared conversation reader and the
   8 km mountain radius answer it; the phone's keyboard mic works; Say It (Labs)
   is linked.
8. **The mountain today** — the full report, unchanged and tested as before; the
   season and the resort's own pages fold into one disclosure.
9. **Suggest something** — the universal queue (ADR 025), plus the site-wide
   "Report a problem or suggest something".

Every card offers **+ My day** (the guide's own day, `PLAN_STORE` + `withStop`,
so the guide opens on it), **♡ Save** (the shared boards path, resolved only when
pressed), and **Who's in?** (the phone's share sheet with the thing, when it is,
and the question; a copied link otherwise). The title opens `/passport/<id>`.

## 3. Decisions

- **One SilverStar.** The front page reads `villageData` (the guide's corpus
  read), not the mountain route's `village` list: the read that worked, and the
  one that keeps to the mountain (3.5 km, Atlas's own locality). ESTABLISHED by
  the brief ("do not create separate SilverStar versions … mountain-specific
  discovery is the default").
- **The area-wide "Around the mountain" shelves and the visitor-facing Atlas
  acquisition request are gone from the page.** `silverStarShelves` and
  `atlasNear` remain for Snow Day's own use; the request text is §5 below.
  HYPOTHESIS: reversible by restoring the section from the pre-M1891 `page.tsx` in git.
- **Photographs of SilverStar itself**, openly licensed on Wikimedia Commons
  (Jack Borno CC BY-SA 3.0 ×3, Jodie Wilson CC BY 2.0), credited on the page,
  under the M1128 rule: mood for the page and its doors, never a find's picture.
  ESTABLISHED by the M1128 owner decision; the choice of these four is a
  HYPOTHESIS (swap in `src/components/silverstar/photos/`).
- **The moment is Passport's reading of the clock**, with boundaries 10 / 15 / 18
  (and before 4 a.m. still "tonight"). HYPOTHESIS; one table in `front.ts`.
- **Mountain Pulse is prompts, not seeded polls.** Creating public Pulses in
  production would be production data written by an agent; the questions open
  the create page instead. Named, not resolved: People's Pulse is a Labs
  experiment outside the day loop (doctrine §9, conflict with §1) — linking it
  from SilverStar makes it more reachable, which is the brief's request.
- **Game night does not claim a venue shows the game.** No Atlas record says so.
- **Challenges are Snow Day's catalogue, unchanged**: the deny-list
  (`checkChallengeText`) applies, everyone-level only, nothing rewards speed.

## 4. Measures

| Journey (from the brief)                       | Before (production)                                          | After (this page)                                      |
| ---------------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------ |
| Find something happening tonight               | Not on the page; guide → Tonight filter                      | Leads after 6 p.m.; quiet night names the next one     |
| Discover a restaurant and add it to a day      | Eat & drink section empty ("Atlas isn't answering"); 2+ taps | 1 tap (+ My day), guide opens on the day               |
| Invite buddies / share one thing               | Share the whole mountain only                                | 1 tap per card (Who's in?); crew day 1 tap             |
| Participate in a mountain challenge            | Not reachable from SilverStar                                | Today's + this week's on the page; 1 tap to a crew day |
| Find and enter Sesh Wars                       | 1 tap (demo); real one "warming up"                          | Same (unchanged: tables not applied)                   |
| Vote on Mountain Pulse                         | Not reachable (0 links)                                      | 1 tap to a filled-in question                          |
| Create a mountain Date Night                   | Not reachable (0 links)                                      | 1 tap; ideas on the mountain named                     |
| Find somewhere to watch a game                 | Not reachable (0 links)                                      | 1 tap to the hockey site; mountain pubs named          |
| Discover a previously unknown local experience | Not on the page                                              | Hidden gems row, rotates daily                         |

Coverage on the fresh production read (2026-12-14, 11,115 candidates): 135
village stops, 107 with a photograph; 10 restaurant/café venues and 2 pubs; dated
events from Dec 17 to March. Engagement: no telemetry exists for this page
(§5, §15.7); the site-wide feedback count is `GET /api/feedback/daily`.

## 5. For Atlas (Passport cannot fix these)

1. `/mountains/silverstar/village` did not answer within 2.5 s on production on
   2026-12-14 while `/mountains/silverstar` did. Passport no longer depends on it
   for the front page; the guide still reads it for menus and resort pages.
2. Restaurants: 11 venues on the mountain vs the resort's 14 + (The Den,
   d'argento, Town Hall, Bear Bites, La Plata were missing on 2026-11-08). No
   menus or specials as Atlas facts; no hours for most venues.
3. No record states which venue shows sports; no live-music listings beyond NYE;
   no lessons/programmes as dated sessions; no social-skiing or club events; no
   community stories.
4. Many dated events share one generic picture of Main Street (Atlas's own) —
   a per-event picture would carry the rows.

## 6. Backlog (continuing, ranked by customer outcome)

State after M1898 (2026-12-15); §9 says what each "done" is.

1. Production check of the journeys above after every release (`~/scratch/m1891/`
   recipe; this doc §4). Continuing.
2. Sesh Wars: the door now points itself (§9). Still owed: the owner applies
   `docs/product/snow/sesh-wars-migration.sql` (ADR 019, proposed); then list
   SilverStar's park features once the resort publishes them.
3. ~~A shared "Save" state on load for signed-in visitors.~~ Done (§9).
4. ~~A crew day seeded with a chosen card.~~ Done (§9).
5. Atlas §5 items as they land: menus/specials, lessons, live music, game nights.
   Nothing new had landed on 2026-12-15 (production still lists 135 village
   stops, the M1891 count; read again at 11:20Z for M1899: 135 stops, 10
   restaurants, 2 après & pubs).
6. A real Mountain Pulse once the owner says agents may publish one.
7. The moment pattern on other front pages: done for Snow's own door (§9). Not
   applied to Christmas (its order is the owner's, already led by "Happening
   today"), Hockey (led by the game clock) or Date Night (one invitation, one
   button); each would be that Experience's own product decision.

## 7. Lessons for every Experience

- An experience's front page should be **its doors**: the shared capabilities,
  opened from the place, each with one action.
- A section that depends on its own Atlas read fails on its own; a page built on
  the read its guide already uses fails once and says so.
- Put actions on every card (day · save · share) before adding another section.
- `next/image` static photos + `sizes` cost nothing at runtime; credit beside
  the picture, never in a footer.

## 8. Verification recipe

```
node scripts/silverstar/village-mock.mjs 3125
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:9 NEXT_PUBLIC_SUPABASE_ANON_KEY=placeholder npm run build
ATLAS_API_URL=http://127.0.0.1:3125 SILVERSTAR_TODAY=2026-12-01 npx next start -p 3120
E2E_VILLAGE=1 E2E_ATLAS=1 E2E_PORT=3120 npx playwright test e2e/silverstar-front.spec.ts
```

`SILVERSTAR_NOW=HH:MM` pins the moment. The mountain reading spec is unchanged:
`node scripts/critic/mountain-mock.mjs 3133 live|stale|absent` +
`E2E_MOUNTAIN=<mode> npx playwright test e2e/snow-silverstar-page.spec.ts`.

## 9. M1898 — the four connections finished (2026-12-15)

- **The Sesh Wars door points itself.** The page asks the database whether the
  competition's table is there (`src/app/snow/_server/seshLive.ts`, the same
  probe `/snow/sesh-wars` uses, remembered 15–60 s, 1.5 s deadline). Not there:
  the door opens the SilverStar demo and the real one is the second link, as
  before. There: the door opens `/snow/sesh-wars` and the demo becomes the
  second link (`seshDoor` in `front.ts`). Nobody edits the page when the
  migration is applied. Production on 2026-12-15 still answered "warming up".
- **Saved state is read once.** `SavedOnPage` (`front/Saved.tsx`) wraps the
  feed with the Pocket's own `useIdeas`: signed in, one boards read marks every
  card "✓ Saved" on load and a Save writes to the same board; signed out, no
  board request is made on load or on Save, and Save offers the sign-in.
- **A crew day starts with what was chosen.** Cards added with **+ My day** go
  with the crew: the Snow Day door reads this phone's SilverStar day and links
  `/snow/new?mountain=silverstar&with=<ids>` (six at most). The start page
  looks each id up in the village's own Atlas stops (an id Atlas does not hold
  there is dropped) and the new day opens with each as an **option** under
  Meals, Après or Activities, labelled as Atlas's — for the crew to vote on,
  never decided for them. Both the one-phone day and the shared day. HYPOTHESIS
  (the door carries the day, rather than a fourth button on every card);
  reverse by rendering the plain `Door` again in `MountainFeed.tsx`.
- **The moment is shared, and Snow's door reads it.** The table lives in
  `src/domain/snow/moment.ts`, read by `momentFrom`
  (`src/domain/experience/moment.ts`); SilverStar's `momentAt` and Snow's use
  the same one. `/snow` shows one lead under the hero — first chair: the snow
  report; the hill: start today's day; last call: après at SilverStar; tonight:
  plan the next one — read from the phone's clock after load, so the page stays
  static. It states no lift, snow or opening fact. HYPOTHESIS; reverse by
  removing `<SnowMomentLead />` from `src/app/snow/page.tsx`.
- **`silverstar-food-m1263.spec.ts` no longer follows the calendar.** It runs on
  the fixture's own day (`e2e/support/fake-clock.mjs`, recipe in the spec) and
  is skipped otherwise.

## 10. M1899 — a cold instance no longer loses the village (2026-12-15)

Read on production at 11:16Z, after M1898 shipped (b4a3985): the first request
to `/snow/silverstar` took 9.3 s and printed "Atlas isn't answering for the
village"; the next three took 0.8–2.3 s and listed 27 cards. Atlas had
answered. The instance was cold: `villageData` read the whole corpus from
Atlas (`discoveryCandidates`) and missed the page's 9 s deadline. It is the
stall October (M1830) and Discovery (M1878) already had.

`villageData` now reads `discoveryPool()` (`src/lib/discovery/corpus.ts`):
Discovery's own shared slice, the whole corpus kept in the Data Cache as
pieces. A cold instance stitches the pieces instead of asking Atlas. It is
Discovery's store and not a village one because the front door and the
guardian keep that index fresh; a store only the mountain page filled would
usually be empty when a cold instance needed it. An outage is still said, not
thrown, and off Vercel the read is unchanged.

Both pages print how the instance came by the corpus, as October and Discovery
do: `data-village-read` (`memory…`, `shared in 1.2 s`, `direct in …`,
`outage…`) on `/snow/silverstar` and `/snow/silverstar/explore`. It is absent
when the 9 s deadline passed first.

Not proven here: the Data Cache exists only on Vercel, so the cold path is
covered by unit tests with a stand-in store (`corpus.test.ts`), not by a real
cold instance. After the release, read `data-village-read` on production; a
value starting `shared` on a slow first read is the fix working, and
`village-unavailable` with no note is the deadline still being missed.

## 11. M1901 — what production said after M1899 shipped (2026-12-15)

`d6fce0c` went live at 11:23Z (release `passport-d6fce0c`, GitHub main
`92be97e`, `dpl_9MAjB1txp8o8xwEdtF5nKNnEySCK`). Read on production between
13:21Z and 13:43Z:

- **One visitor at a time** (4 reads at 13:21Z, 3 at 13:43Z after 17 idle
  minutes): 0.8–2.2 s, `data-village-read="memory, … s old"`, the village
  listed. Every one landed on a warm instance, so none of them tested the cold
  path.
- **Many at once** (three bursts of 8–14 parallel reads, 32 in all): 14
  answered from memory in 1–3 s; 6 answered `shared in 2.4–5.5 s`, and 5 of
  those 6 said `filled from Atlas by a cold instance`; **12 took 9–10 s and
  printed "Atlas isn't answering for the village"** with no note. One read
  said `shared in 2.4 s, 4 pieces written`: an index was there and 4 of its 29
  pieces were not.
- The same burst on `/discovery` (6 reads): 26–36 s each, all
  `filled from Atlas by a cold instance`, one `outage in 31.8 s; read again`.

So the fix is half proven. A cold instance now reads the shared store and
says how; what it did not find, in these bursts, was a complete index to
stitch, so it read Atlas after all, and when Atlas took longer than 9 s the
village was lost exactly as before. Not established: why the index or its
pieces were missing. Two readings fit, neither tested: (a) the index is only
cut by an instance that read Atlas itself, an instance that stitched never
cuts one, so on a quiet site the newest index ages past the hour's lookback
and the next cold arrival pays for Atlas in the foreground; (b) a burst
arrives while another instance is still writing its pieces. The bursts were
this mission's own, so (b) may be an artefact of the measurement. No code was
changed: the store is shared with October, Discovery and Christmas, and a
change to it without the cause would be a guess.

Unchanged the same hour: 135 village stops (Restaurants 45 on the chip, 10
dining cards on the default view, Après & pubs 2), 21 cards saying "Hours and
dates: Atlas doesn't say", Sesh Wars "warming up".

**Sesh Wars' tables are not a routine step.** `sesh-wars-migration.sql` opens
real riders' video uploads: a Storage bucket that is metered past 1 GB (about
50 clips) and that the rollback leaves in place, a self-declared 13–17 age
band, and a moderators table someone must fill. ADR 019 says "Awaits the
owner" and `docs/product/snow/SESH-WARS.md` §9 lists the plan, the age model
and the moderator as the owner's calls. It stays with the owner.

## 12. M1965 — the page became the mountain template (2026-12-16)

Operation First Chair moved this composition onto one template for every
mountain (`docs/product/mountain/FIRST-CHAIR-M1965.md`): warm white, a fixed
A–I order with section navigation, the moment naming the hour instead of
reordering the page, equal cards (Avaware no longer a banner), and Big White
as the second configuration. Every capability in §2 and §9 is kept;
`MountainFeed.tsx` and `PosterCard.tsx` are gone.

## 13. M1979 — nobody waits for Atlas while there is something to stitch (2026-12-16)

M1976 read production four times back to back and one read said "Atlas isn't
answering for SilverStar's village right now": the burst problem of §11.

**What the code said, and what was reproduced.** The store
(`src/lib/data/sharedSlice.ts`) had two gaps, and §11's reading (a) was one
of them:

1. Only an instance that holds the corpus cuts an index, and an instance that
   stitched never holds it. Once the instance that last read Atlas is gone,
   the newest index ages out of the hour's lookback and the next cold arrival
   reads Atlas in front of its visitor. The mountain page waits 9 s; Atlas
   takes 20–35 s.
2. The page that gave up at 9 s left its fill running with nothing holding
   the instance open. Next writes an `unstable_cache` result through the
   request's pending writes, which had already been flushed, so the index and
   pieces that fill was making were not sure to reach the store for the next
   arrival.

Reproduced locally on the built app with `VERCEL=1`, the 2026-12-15
production corpus (13 MB, 29 pieces) and an Atlas stand-in held to 15 s per
corpus read: a cold instance with an empty store answered in 9.1 s with the
village lost.

**What changed.**

- An instance that has to look `RENEW_BACK` (3) buckets back still answers
  from what it stitched, then reads Atlas **behind the answer** and cuts the
  current bucket's index. One instance per bucket does it: a claim in the same
  store, looked for after a random wait of up to 4 s, because cold instances
  arrive together and each would otherwise read the whole corpus at once. A
  lost claim, an outage or a failed write changes nothing; the next bucket's
  reader tries again, and three buckets remain before anybody would wait.
- Every fill is handed to `after()`, so it and its writes finish whether or
  not the page is still waiting.
- The note says so: `…, index 3 buckets back, renewing behind`.

October, Discovery and Christmas's callers of the same store get the same
behaviour. Nothing a visitor reads changed, and the shared copy is still at
most an hour old (now usually under forty minutes).

**Measured locally** (same set-up, instances sharing one Data Cache, the
clock of the later ones moved 31 minutes on):

| Read                                     | Answer                                                                         | Atlas corpus reads                 |
| ---------------------------------------- | ------------------------------------------------------------------------------ | ---------------------------------- |
| Cold instance, empty store               | 9.1 s, village lost                                                            | 1 (in front of the visitor)        |
| Second cold instance, 30 s later         | 1.6 s, 33 cards, `shared in 0.2 s`                                             | 0                                  |
| Two cold instances at once, 31 min later | 1.6 s each, 33 cards, `shared in 0.2 s, index 3 buckets back, renewing behind` | 1 between them, behind the answers |
| Another cold instance after that         | 1.6 s, 33 cards, `shared in 0.2 s, index 1 bucket back`                        | 0                                  |

**Not proven.** A local process is never suspended after it answers, so gap 2
is shown by the code path and a unit test (`corpus.test.ts`, "finishes the
last-resort fill for a page that stopped waiting"), not by Vercel. The first
row can still happen: a store with no index at all (the first read after the
keys change, or an hour with no reader of October, Discovery or a mountain)
has nothing to stitch, and that visitor waits for Atlas. Production was not
caught failing this session, so gap 1 is consistent with what it showed and
not confirmed by it: 28 reads between 13:52Z and 14:13Z, all listing the
village; the 7 that landed on cold instances found the index one bucket back
(13:52Z), two back (14:03Z) and one back again (14:13Z). An instance holding
the corpus was alive and cut an index when a request reached it after its
copy went stale; the failure needs that instance gone for an hour.
After the release, read `data-village-read` in a burst: `renewing behind` on
a fast answer is the change working; a 9 s answer with no note is the
remaining first-fill case.
