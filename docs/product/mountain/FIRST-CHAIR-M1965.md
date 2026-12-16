# Operation First Chair — the mountain experience standard (M1965)

_Owner brief "P0 — Operation First Chair", 2026-12-15. Doctrine §10, "Every
mountain is one template"._

> First chair. Last call. Everything in between.

## 1. What production was (audit, 2026-12-15 22:10 PT)

Before screenshots (phone 390 and desktop 1440) of `/snow`, `/snow/silverstar`,
`/snow/silverstar/explore` and `/snow/sesh-wars`: `~/scratch/m1965/before/` on
Metatron (not committed: third-party listing text and photos).

| Finding                        | Evidence                                                                                                                                                                                                                             |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Dark navy everywhere           | `/snow` and `/snow/silverstar` used the "alpine night" palette end to end.                                                                                                                                                           |
| Oversized business banner      | Avaware (Bradley) was one wide banner on both `/snow` and `/snow/silverstar` (`OffBeatenSection`, single item laid wide).                                                                                                            |
| Hours pasted onto pictures     | Every restaurant card on SilverStar printed Atlas's whole raw hours text (`whenLine`) over its picture: "Winter hours (as printed 2026-11-29): Mon Closed; Tue Closed; …", overflowing the frame.                                    |
| Order by clock, not by need    | The "moment" reordered the page (tonight or après first), so the same visitor saw a different page each hour; no section navigation.                                                                                                 |
| Phone read lost the village    | The phone read at 22:10 PT rendered no village rows (cold read; M1901 §11 explains the cause, unchanged here).                                                                                                                       |
| One mountain, hard-coded       | `villageData`, `crewDayHref`, `seshDoor`, Pulse questions, `ShareMountain` and the crew-day seeding all said SilverStar in code. Big White had no page (`/snow/big-white` 404).                                                      |
| Sesh Wars already one platform | `/snow/sesh-wars/m/<id>` and `/snow/sesh-wars/demo/m/<id>` serve any mountain from one codebase (features catalogue per mountain). Nothing to merge; the real competition still says "warming up" (migration owner-only, M1901 §11). |

## 2. What was built

**One template, a configuration per mountain.**

- `src/domain/mountain/destinations.ts` — `MountainDestination`: name, where,
  path, village centre and radius, hero photographs, accent colours, village
  guide (if built), Discovery and Christmas place ids, the activities the
  mountain offers. SilverStar and Big White. Activities are named in a
  visitor's words (Skiing & snowboarding, Nordic & snowshoeing, Tubing,
  Skating, Pond hockey, Lessons, Specialty programs, Not skiing today), each
  evidenced by Atlas's kinds and words.
- `src/domain/mountain/home.ts` — pure composition, unit-tested
  (`home.test.ts`): what's on (Today · Tomorrow · This weekend · Upcoming,
  each series once, nothing past), Christmas on the mountain (in season, never
  expired), things to do (only groups Atlas has a record for), eat & drink
  (Coffee & breakfast · Lunch · Restaurants · Pubs, après & nightlife · Dining
  experiences), off the beaten path, the curated days, the card's one-line
  _when_ (no hours on pictures), shared-picture detection.
- `src/app/snow/_mountain/MountainHome.tsx` — the page: A welcome · nav ·
  B mountain today · C what's happening · D things to do · E eat & drink ·
  F off the beaten path · map · G make it a day · H bring your crew · I Sesh
  Wars · say it your way (where Discovery knows the place) · the full report
  (folded) · suggest something · "independent guide, not the resort's site".
- `src/components/mountain/` — `MountainCard` (one size everywhere: 4:3
  frame, kind, when, name, two lines, actions), `ChipShelf` (chips over three
  across on a desktop, a sideways swipe on a phone), `MountainMap` (the shared
  `StopsMap`, one layer at a time, numbered list beside it).
- Pages: `/snow/silverstar` and `/snow/big-white` are each four lines.
- `/snow` is the gateway: photograph, choose a mountain (cards for each
  destination + "Every mountain" → `/snow/mountains`), plan a day for me or
  the crew, Sesh Wars, Off the beaten path as equal cards, the journey.

**Generalised, not copied:** `villageData(mt, pool, area)`, `crewDayHref(ids,
mountain)`, `seshDoor(live, mountain, name)`, `mountainQuestions(name)`,
`CrewDayDoor`, `StopActions` (light tone, mountain name, `dayPlan`),
`ShareMountain`, `SilverStarConditions(mountainName)`, `/snow/new` crew seeding
for any destination, `OffBeatenSection equal`.

**Removed (superseded, not lost):** `MountainFeed.tsx`, `PosterCard.tsx`,
`front.module.css` and the unused `Head`/`Shelf`/`More`/`SnowLine` parts. Every
capability they rendered is on the template.

**Preserved:** + My day (SilverStar's village guide), Save on the shared boards
(read once per page), Who's in?, the crew day carrying picks, today's and this
week's challenge, Mountain Pulse prompts, Date Night, game night with the
mountain's pubs, Go analog, the Sesh door that points itself (`seshLive`), the
sentence box asking Discovery at SilverStar, the full report and season facts,
Suggest something, `data-village-read`, the 9 s village deadline.

## 3. Decisions

- **The moment names the hour, it no longer reorders the page.** The brief's
  hierarchy is fixed (A–I); the moment's kicker sits over "{Mountain} today"
  and the Eat kicker says "Last call" after three. ESTABLISHED by the brief §5.
- **A picture Atlas put on three or more records is not the thing's own**
  (84 SilverStar events share one Commons photo of the village): the card
  shows the plain tinted frame. HYPOTHESIS; reverse by passing an empty set
  from `sharedPictures` in `MountainHome.tsx`.
- **Venue hours are not on cards**: the card says where; the thing's page says
  its hours with their source. ESTABLISHED (the bug in §1).
- **Big White photographs**: Wikimedia Commons, "1Mikeblackdimond.jpg"
  (Mikeh0303, 2006, CC BY 2.5) and "Gem Lake Express.jpg" (Hamedog, 2006,
  CC BY-SA 3.0), credited beside the picture, mood only (M1128 rule). The
  gateway's hero is the Gem Lake chair. HYPOTHESIS on the choice.
- **Accent colours**: SilverStar `#e2572b` (alpenglow), Big White `#1f6fb2`.
  HYPOTHESIS (one line each in `destinations.ts`).
- **No resort affiliation is implied**: every mountain page says it is an
  independent guide. ESTABLISHED by the brief §3.
- **Big White has no village guide**, so "+ My day" is not offered and Plan a
  Day starts a Snow Day at Big White. Building a guide there is broad work the
  brief deferred.

## 4. Customer journeys (local, production corpus 2026-12-15, 11,187 records)

| Journey                               | Path on the new page                                                                            |
| ------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Where should I eat lunch?             | Nav → Eat & Drink → Lunch chip                                                                  |
| What's happening tonight?             | What's On → Today (evening times on each card); Christmas chip in season                        |
| What can my family do without skiing? | Make it a day → I don't ski / Family snow day; Things to Do → Tubing, Skating, Not skiing today |
| Where can I go for après?             | Eat & Drink → Pubs, après & nightlife; Make it a day → Just here for the après                  |
| Plan a mountain date                  | Make it a day → Mountain date → `/datenight`                                                    |
| Organize a group snow day             | Hero → Bring the crew, or Bring your crew → Start a crew day (picks carried on SilverStar)      |
| Find Sesh Wars at this mountain       | Section I → `/snow/sesh-wars/demo/m/<id>` (real one when switched on)                           |
| Discover Christmas experiences        | What's On → Christmas chip; Make it a day → Christmas on the mountain                           |
| Find an activity on the map           | Nav → Map → Things to do layer → numbered pin ↔ list → its page                                 |

## 5. SilverStar content gaps (production read 2026-12-15 22:19 PT)

135 village stops (98 dated events), 3 "other", **none expired** on that read.

- **Photographs:** 28 stops have no picture; 84 of the 107 pictured share one
  Commons photo of Main Street. Without one of their own: Francuccino's Gelato
  and Frank's Fries, Out of Bounds Bistro, Pizza Gratta, Bugaboos Bakery Café,
  La Stella, The Red Antler, Tube Town Café & Bar, Paradise Camp, Paradise
  Lodge, Elevate Spa, Brewer's Pond, the Gondola, Sovereign Lake Nordic Centre,
  the cabins and lookouts, five places to stay.
- **Hours:** all 12 restaurant and pub venues lack structured hours Atlas
  states as current (Francuccino's, Long Johns Pub, Out of Bounds, Pizza
  Gratta, Black Pine Social, Bugaboos, Bulldog Grand Cafe, La Stella, The Red
  Antler, Tube Town Café, Paradise Camp, Paradise Lodge); several carry pasted
  "as printed" text with conflicting values.
- **Missing restaurants** (resort lists 14+; M1891 §5): The Den, d'argento,
  Town Hall, Bear Bites, La Plata.
- **Missing activities and programs:** no lessons or ski-school sessions, no
  specialty programmes or camps, no pond hockey, one skating venue, one tubing
  venue, no fat biking; no live music beyond New Year's Eve.
- **Duplicates:** none by title on this read.
- **Expired:** none in the village read (Discovery's pool drops past events).
- **Map locations:** every stop listed has Atlas coordinates (a stop without a
  point is not a stop); records Atlas holds without one are invisible here.

Big White (same circle, 3.5 km): 33 stops (26 events), 5 food & drink venues
(Fourth Ace Bar & Smokehouse, Snowshoe Sam's, Toasty, The BullWheel, The
Market — none with hours), **4 expired events still in the read** (Fireworks
Dec 5, Horse-Drawn Sleigh Rides Dec 14, Monday Music Bingo Dec 7, Trivia Night
Dec 9; the template drops them), one duplicate ("Big White Ski Resort" ×2), 9
without a picture. Live conditions: depends on Atlas serving
`/mountains/big-white` (unknown until production answers).

## 6. Atlas handoff (requests, not sent by this mission)

1. Photographs of the thing itself for the SilverStar venues above, and per-event
   pictures instead of the shared Main Street photo.
2. Structured, current hours for the 12 SilverStar and 5 Big White food & drink
   venues.
3. The five missing SilverStar restaurants; lessons, ski school, programmes and
   camps as records (dated sessions where they run); pond hockey and skating
   rinks; live music.
4. Big White: retire or close the four past events from the corpus feed; merge
   the duplicate resort record; `mountain/1` for `big-white` (snow, lifts, runs,
   webcams) if not served.
5. Unchanged from M1891 §5 / M1901 §11: `/mountains/silverstar/village` timing,
   the cold-read index.

## 7. Founder decisions outstanding

- Sesh Wars tables (`docs/product/snow/sesh-wars-migration.sql`, ADR 019):
  metered Storage, age band, moderators — still owner-only (M1901 §11).
- Whether Big White gets a village guide (filters + a day built by hand) like
  SilverStar's, or Plan a Day stays a Snow Day there.
- Which mountain is next, and whether Discovery should hold a sentence to Big
  White's radius (`onSite.ts`, doctrine §12 "Adding a town is a product
  decision").
- The accent colours and photographs above (hypotheses).

## 8. Verification recipe

```
node scripts/silverstar/village-mock.mjs 3125
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:9 NEXT_PUBLIC_SUPABASE_ANON_KEY=placeholder npm run build
ATLAS_API_URL=http://127.0.0.1:3125 SILVERSTAR_TODAY=2026-12-01 npx next start -p 3120
E2E_VILLAGE=1 E2E_ATLAS=1 E2E_PORT=3120 npx playwright test e2e/silverstar-front.spec.ts e2e/silverstar-village.spec.ts e2e/snow.spec.ts e2e/snow-moment.spec.ts
```

For the production corpus: `node ~/scratch/m817/tools/prod-corpus-discovery.mjs
out.json https://gohaveaday.com` and `~/scratch/m1440/fresh-standin.mjs out.json
3126` in front of the mock, `ATLAS_API_URL=http://127.0.0.1:3126`.
