# Christmas — desktop review final polish (M1179)

**Owner brief:** "CHRISTMAS — DESKTOP REVIEW FINAL POLISH", 2026-11-28. A
polish, not a redesign: the top filters, three-column cards, horizontal
collections, View-all grids, the Bethlehem Star and SilverStar showcases and
the identity are unchanged. Builds on [M1175](LAYOUT-FLOW-M1175.md).

## What changed

| Brief                        | Now                                                                                                                                                                                                                                                                    | Code                                                                 |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| 1 Featured events            | Every featured card (headline, also-today, SilverStar, Bethlehem Star, the event's own page) has **Save · View event · Directions · Official website**. View event is the event's own Christmas page. A press source says "News report". Good to know stays collapsed. | `FeaturedActions.tsx`, `featured.ts` (`source.kind`)                 |
| 2 Date filtering             | Confirmed events and seasonal activities are separated, dated looks included. A dated look is complete (no 48-find cap). A consistency test checks every Coming up card against its View all.                                                                          | `finder.ts` (`viewOf`, `DATED_CAP`), `consistency-m1179.test.ts`     |
| 2 "On now"                   | Only a single dated occurrence whose stated start and end cover now. A run of days is **Ongoing**; a day with no stated hours is **Today**.                                                                                                                            | `when.ts` (`phaseAt`, `Phase`)                                       |
| 3 "Might be on"              | Retired. **More winter adventures** is a horizontal row, badge "Seasonal", and says no particular day is promised. Dated looks also get **Seasonal activities** (stated hours or season include the day) as its own row.                                               | `Finder.tsx`, `FindCard.tsx` (`seasonal`), `discover.ts` shelf title |
| 4 Make an evening of it      | No after-8 pm rule. Any restaurant not shut that day; those with published hours first, the rest "Hours not listed". One card per restaurant. Image, Save, Directions, View details. **View all N restaurants** → `/christmas/dining`.                                 | `nearby.ts` (`diningNear`), `DiningCard.tsx`, `app/christmas/dining` |
| 5 Lights                     | See below.                                                                                                                                                                                                                                                             | `lights/refresh.ts`, `tour.ts`, `TourBuilder.tsx`, `MapPreview.tsx`  |
| 6 Make Christmas your own    | Untouched. No Christmas voice engine; the shared Labs mission owns conversational discovery.                                                                                                                                                                           | —                                                                    |
| 7 Source / data transparency | "How we chose these" is unchanged; source labels sit in link titles; attribution lines on photos stay.                                                                                                                                                                 | —                                                                    |

### Lights

- **"Warm up before or after"** (the disconnected shelf) is gone from the
  Christmas page. Optional refreshment stops — Atlas cafés, restaurants, pubs
  and breweries, local favourites and festive food with confirmed dates — are
  offered **inside the tour builder** within 1.5 km of the route, dropped when
  their own hours say shut or closing before ~5:30 pm, and say "Hours not
  listed" otherwise. Add, Swap and Remove on the tour.
- **The 87-minute estimate** for two displays was not a driving error. Its two
  stops were festive stops (40 minutes each at the stop) 1.8 km apart: 7
  minutes driving + 1 h 20 min at the stops. Cards now say that split and
  "stops" rather than "displays". Legs over 6 km are timed at highway speed.
- **The map card** draws the real pins on a projected street grid (no tile
  service, no key).

## Why Lake Country Star Light Up could appear in Tomorrow's row and not in View all

**Not reproducible on production at e7c272a** (2026-11-28 19:00 Pacific): the
record (Event, 24.2 km from Vernon, `occurrence: single day`, Atlas
`onDate: "on"`, picture "exact") is in both the Tomorrow row and the View all
tomorrow grid. The two lists come from different answers, though: the row from
the undated answer sorted by `hostOrder` (picture before distance), the grid
from a dated answer sorted by `ranker` (distance before picture) **and capped
at 48 finds**. A far, pictured event could therefore be in the row and cut from
the grid on a busy day. The dated answer is now complete, events and seasonal
activities are split the same way in both, and `consistency-m1179.test.ts`
guards it. If the owner saw it at another time, the likelier remaining cause is
Atlas data changing between the two reads (the record was given its picture on
2026-11-28).

## Atlas data dependencies

- Opening hours for restaurants, cafés and pubs (Atlas holds stated hours on a
  small share; the rest read "Hours not listed").
- Event times for whole-day stamps and per-venue occurrences (see M1175 table).
- Daily hours for multi-day runs: until Atlas states them they read "Ongoing".

**Not an Atlas gap (M1457, 2026-12-08):** pins on the lights map are Passport
submissions (`src/app/christmas/_server/lights.ts`, reviewed through
`/christmas/lights/review`). Atlas holds 2 Okanagan lights records and both have
coordinates. More pins come from people submitting lights, not from Atlas.
