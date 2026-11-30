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
