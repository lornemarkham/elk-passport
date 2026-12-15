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

1. Production check of the journeys above after every release (`~/scratch/m1891/`
   recipe; this doc §4).
2. When Sesh Wars' tables are applied (owner, ADR 019), point the door at the real
   competition and list SilverStar's park features once published.
3. A shared "Save" state on load for signed-in visitors (one boards read for the
   whole page, not per card).
4. A crew day seeded with a chosen card (Snow Day's `/snow/new` takes a mountain,
   not an Atlas stop yet).
5. Atlas §5 items as they land: menus/specials, lessons, live music, game nights.
6. A real Mountain Pulse once the owner says agents may publish one.
7. Apply the moment pattern (clock → what leads) to other Experiences' front
   pages; it is a pure function and a table.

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
