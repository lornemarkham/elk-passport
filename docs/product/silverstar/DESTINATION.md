# SilverStar village guide (M1255, 2026-11-29)

**Brief:** "P0 — SILVERSTAR FLAGSHIP EXPERIENCE" (mission 1255, AUTO-SHIP).
**Where:** `/snow/silverstar/explore`, linked from the flagship page
(`/snow/silverstar`). The mountain-today page (M1201–M1225) is unchanged.
**Code:** `src/domain/silverstar/` (stops, filters, series, plan, with tests on
a saved production read), `src/app/snow/_server/village.ts` (the one Atlas
read), `src/components/silverstar/` (Explorer, StopCard, VillageMap, MyDay),
`scripts/silverstar/village-mock.mjs` and `e2e/silverstar-village.spec.ts`.

## Source rule

Atlas only. The corpus read is `discoveryCandidates()`, the same one Discovery
and the mountain page use; the resort's own pages (menus, maps, services) come
from Atlas's `mountain/1` routes. Passport keeps no destination table. A stop is
an Atlas Experience inside 2.5 km of the village with a point; every field is
something Atlas stated or is listed as unknown on the card.

## What a visitor gets

| Brief item                 | Where                                                                                                                                   |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Interactive map            | MapLibre night map (the Christmas lights map): places pinned, the day numbered and routed                                               |
| Restaurants and pubs       | "Eat & drink" chip; dining and pubs/après typed from Atlas's own words; resort menu links                                               |
| Today / tonight / upcoming | Range buttons; a pick-a-day date; "after" time filter                                                                                   |
| Recurring schedules        | "Every week": a series read from Atlas's dated sessions (Night Skiing: Fridays and Saturdays)                                           |
| Family / date night        | Who filter. Kids/adults-only only from Atlas; tubing, skating, Santa and dinner, music, spa are **Passport's idea**, labelled           |
| Accommodation              | "Where to stay": Atlas's lodging records, resort booking link, honest "no prices" note                                                  |
| Directions and parking     | Directions links per stop and to the village; the resort's parking map from Atlas; the missing lot detail said                          |
| Imagery                    | Only Atlas's `presentationImage`/context picture under the existing card-picture rules, credited, labelled when not of the place itself |
| Itinerary                  | "My day": arrive time, stops in order, timed, walking gaps, reorder/remove, share link, saved on the phone                              |
| Filters                    | Date and time, budget, family/couples, indoor/outdoor, kind of thing                                                                    |

## Honesty rules (tested)

- A filter has three answers per stop: match, fail, **Atlas doesn't say**. The
  last goes in a "not confirmed" group with the filters named; it is never a yes.
- Budget: Atlas states no price for any village stop today (0 of 130), so
  "Free" confirms nothing and says why.
- A clock time is stated only when the publisher stated one (`timePrecision`);
  day-only dates say "time not stated". BC stays on UTC-7 from 2026-11-01
  (`legalTime.ts`).
- Every length in a day says where it came from: published, Atlas's visit, or
  Passport's estimate. A published event keeps its own time; a clash is flagged,
  never silently rearranged. Dinner in the sample starts from 5 p.m.
- Walking gaps are straight-line estimates and labelled so.
- Events sit at the resort's one point in Atlas, so they are listed, not pinned.

## Atlas read on 2026-11-29 (production)

130 village stops: 40 dining (including dated dinner tours), 2 pubs, 26 other events, 31 skiing sessions (night
skiing, races), 13 art and workshops, 5 music, 7 places to stay, 2 snowshoe,
1 each tubing, skating, spa and shop. Dated for 109, indoor/outdoor for 98, a
photo for 18, **a price for none**, and no opening hours for any place. Events
have no point of their own beyond the resort's. 109 events (Night Skiing,
Paradise Camp Snowcat Dinners, Light Up, New Year's Eve, workshops) are already
served.

## Not done, and why

- **Prices, opening hours, parking lots, room availability, live music nights
  beyond the dated events:** Atlas does not hold them. They become filters that
  confirm things as soon as Atlas states them: no Passport change is needed.
- **The day is not an Adventure.** It lives on the phone and in a `?plan=` link.
  Wiring it to the shared Adventures core (invite, vote, recap) is the
  doctrine's path (§9) and an owner decision.
- **Photos of restaurants and pubs:** none are held for the place itself; the
  cards say so rather than borrow one.

## Verify

`node scripts/silverstar/village-mock.mjs 3125`, then a server with
`ATLAS_API_URL=http://127.0.0.1:3125 SILVERSTAR_TODAY=2026-12-01`, then
`E2E_VILLAGE=1 E2E_PORT=<port> npx playwright test e2e/silverstar-village.spec.ts`.

## Redesign: practical discovery and planning (P1, production review 2026-12-07)

The first production review found the guide too long and text-heavy, with the
map squeezed beside a narrow list. The layout changed; the content and the
honesty rules did not.

- **Full desktop width.** The guide uses the whole screen. On desktop the cards
  sit three to a row on a shelf, and the map is a sticky split column on the
  right. On a phone each category is a swipeable row.
- **One finder.** Today, Tomorrow, This weekend, Tonight, Coming up and Pick a
  day, each with its count. "This weekend" is the coming Saturday and Sunday
  (or what is left of the weekend). Categories are Restaurants, Après & pubs,
  Activities, Lessons & skiing, Events & live music, and Stay & shops, each
  with a count. The places-or-events split and the day, time, who, inside/out
  and budget filters sit under "More filters", which opens itself when one of
  them is in use.
- **On the mountain only.** A toggle keeps what Atlas places on Silver Star
  Mountain. A stop Atlas places in Vernon is left out. A stop with no stated
  place is _not confirmed_, never confirmed on.
- **Planning early.** "Build your day" sits directly above the results as one
  line, and opens into the day builder.
- **Clickable photographs and titles.** Both open the card's own details in
  place, and "Full details" opens the whole Atlas record on `/passport/<id>`.
  The old card linked `/places/<id>`, which reads Atlas's Places catalogue
  only: a pub (an Organization) or a gingerbread night (an Event) returned
  "Place not found" there. See "Decisions" below.
- **Lessons & skiing** is Atlas's skiing type. Atlas does not mark lessons
  apart from runs, so the label names what the group holds, no more.

Verified on the production build against the saved 2026-11-29 Atlas read
(stand-in `scripts/silverstar/village-mock.mjs`). The village guide specs
(`e2e/silverstar-village.spec.ts`, `e2e/silverstar-door-m1266.spec.ts`) pass.
The map renders in the production build; it did not render in the dev server
in the headless sandbox, so that check is on the build.

## Decisions (M1440, 2026-12-08)

**Where a village stop's details live: `/passport/<id>`.** Village stops are
Atlas records of three kinds (Place, Organization, Event; the saved production
read holds all three). `/places/<id>` answers only for the Places catalogue:
on production, Tube Town (a Place) renders there and Long Johns Pub (an
Organization) is "Place not found". `/passport/<id>` is the subject page
Discovery already links every kind to; it renders Tube Town, Long Johns Pub and
Gingerbread House Making Nights on production (probed 2026-12-08). So the card
keeps its in-place details and offers "Full details" to `/passport/<id>`; no
new route, no second detail page. Reversible: the one link in `StopCard.tsx`.
Christmas's own event page (`/christmas/event/<id>`) stays Christmas's; the
village guide is Snow's and does not borrow it.

**The flagship `/snow/silverstar` is not redesigned under this brief.** The
production review named the page that is "long, text-heavy and wastes
significant screen space alongside its map"; the flagship has no map (the
resort's maps open on its site), the guide did. The flagship is a separate
owner decision. It is still long: eight stacked sections at a 5xl width. If
that brief comes, the guide's shelf, finder and card are the parts to reuse.

**The food spec was never the guide's.** `e2e/silverstar-food-m1263.spec.ts`
fails the same way on a clean `f71b7bc` build: the Christmas page's "Coming up
· In the next two weeks" row (M1178) sits above the finder, and from 2026-12-05
it holds the December 19 gingerbread night, so the first event card on the page
was no longer the finder's. The spec now compares the dining cards with the
finder's own first card, which is what M1263 meant.
