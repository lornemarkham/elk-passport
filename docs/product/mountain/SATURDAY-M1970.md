# Make it a day — a couple's Saturday at SilverStar (M1970)

_Owner brief "P0 — SilverStar: make it a day", 2026-12-16. Builds on
`FIRST-CHAIR-M1965.md`; the template stays, nothing is redesigned._

## The test

A couple visits SilverStar this Saturday and wants to: choose Friday night or a
Saturday-morning drive, find an early coffee, confirm season passes, see open
lifts and runs, ski the morning, find a late lunch, meet friends at Long John's,
and find a Christmas tree where cutting is permitted.

## What was built (all in the shared template; Big White inherits the date sheet)

| Need                                     | Where                                                                                                                                                              | Source of truth                      |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------ |
| Identity                                 | hero character chips (`MountainDestination.character`)                                                                                                             | configuration                        |
| Choose a date                            | `?date=YYYY-MM-DD`, chips Today/Tomorrow/Sat/Sun/opening weekend + a date box; plain links and a GET form (no script, shareable)                                   | `plan.ts` `resolveDate`, `dateChips` |
| That day's mountain                      | published season state, lift hours with quote, source, read date, the resort's own caveat; forecast when Atlas's five days reach it; live counts only for today    | `resorts.ts` + Atlas `mountain/1`    |
| Early coffee / late lunch / meet friends | three slots from the village's venues, each venue once, hours for that weekday only if Atlas states them, otherwise "No hours in Atlas" + the resort's dining page | Atlas stops                          |
| Dated things                             | that date's events, earliest first                                                                                                                                 | Atlas stops                          |
| Stay                                     | "Where to stay": Atlas's places to stay, the resort's lodging and deals pages, operator booking link (Bulldog Hotel); no price, no availability                    | `practical` config                   |
| Passes, road                             | Ikon Pass, Star Card, winter tickets, DriveBC — each linked and named                                                                                              | `practical` config                   |
| Open lifts and runs                      | "Lifts & runs": per-area open counts (Atlas `byArea`, newly read); named lifts and runs listed the moment Atlas supplies `items`                                   | `mountainRead.ts`                    |
| Christmas tree                           | says Atlas holds no cutting areas, names no spot, links the Province's permit page                                                                                 | official source                      |
| Beyond the resort                        | Discovery questions not held to the mountain, Vernon town page                                                                                                     | `beyond` config                      |
| My Day / sharing                         | every row has + My day (the guide's own day, dated to the chosen date), Save, Who's in?; "Open my day"; "Plan it with the crew"                                    | existing shared pieces               |
| Browsing                                 | all earlier sections unchanged and still readable with nothing chosen                                                                                              | —                                    |

## Decisions

- **Accommodation vs doctrine §12 ("A bed is asked for, never offered").** That
  rule keeps beds out of Discovery's feeds. Here the visitor opens a destination
  page whose nav says "Stay"; it is asked for, in its own section. ESTABLISHED
  reading, HYPOTHESIS that the owner agrees; reverse by removing `StaySection`.
- **No prices, no availability, anywhere.** Links only. ESTABLISHED (brief).
- **Individual lifts and runs are not on production yet.** Atlas serves counts
  and per-area counts. The reader accepts `items` now; the Atlas request
  (mission 1972) asks for them. Until then the page says so and links the
  resort's live list.
- **The tree card names no place.** Nothing in Atlas; the official permit page
  is the honest answer.

## Verification

`e2e/silverstar-saturday.spec.ts` (phone 390 and desktop 1440): the whole
journey above, a second test that adds a coffee and a lunch to My Day and finds
both in the guide, and a test that bad dates fall back to today. Local, on the
village stand-in (`SILVERSTAR_TODAY=2026-12-01`, Saturday = 2026-12-05).
