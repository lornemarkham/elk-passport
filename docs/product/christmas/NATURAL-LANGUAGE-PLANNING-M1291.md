# Natural-language planning accuracy (M1291)

The owner's test request, kept word for word as a regression test
(`src/domain/christmas/natural-language-m1291.test.ts`):

> Plan a Christmas date night for two on December 5. Starting at SilverStar at
> 4 pm. Dinner at the Red Antler, Christmas lights and hot chocolate. Home by
> 10 pm. Keep driving to a minimum.

It planned two Vernon bakeries and 47.4 km of driving. Three faults, not one:

1. **Wrong starting point.** `planFor` let the town the page was showing
   (Vernon) outrank the town the sentence named. The sentence now wins; if a
   plan is still measured from another town, a notice says so.
2. **A named venue was just another search term.** "Dinner at the Red Antler"
   was read as "dinner", and the ranker then marked a pub down for a romantic
   dinner. A venue named for a part is now a **requirement**: it is looked for
   by name in the whole pool, and is planned, or the part is shown unresolved
   with the reason (no such place in Atlas; closed that day by its own hours;
   closes before you would arrive; not listed for that day). It is never
   replaced by another place. Others are offered, not chosen.
3. **The way home was not counted** and "keep driving to a minimum" was not
   read at all.

## Requirements and preferences

| Said                                  | Kind        | What the plan does                                                                                                                                                                                              |
| ------------------------------------- | ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| a day, a start time, "home by"        | requirement | Used as said; "home by" is checked against the drive back.                                                                                                                                                      |
| each part named (dinner, lights, ...) | requirement | One stop each, planned or unresolved. Never dropped.                                                                                                                                                            |
| a venue named for a part              | requirement | That place or an explained gap. Never substituted.                                                                                                                                                              |
| "keep driving to a minimum", "nearby" | preference  | Parts looked for within 8 km, nearness weighted 4x, lights within 3 km of each other. Widens, and says so, only where nothing near fits. Never overrides a requirement; a notice says when it could not be met. |

## Suitability and hours

A named venue's suitability is **said, not used to swap it**: a pub for a date
night's dinner stays, with "Atlas lists it as a pub". A café asked for as
dinner says Atlas doesn't say it serves dinner. Opening hours come only from
Atlas's stated hours (`statedCloseOn`); where Atlas holds none, the stop and a
plan-level notice say the day is unconfirmed.

## Time and the map

- A day started in the afternoon puts the hot chocolate before dinner, and
  dinner is not earlier than 5:00 pm (`NOMINAL.dinner - 30`) unless its time
  was set by hand. Lights wait for dark (5:00 pm).
- The way back to where the day started is counted in the kilometres, the
  time, and the "home by" check (`Itinerary.returnTrip`). "Home" is taken to be
  the starting town, and the plan says that.
- `routeOf(itinerary)` is the one route: start, each place in order (a lights
  tour's displays one by one), the way back. The map draws it and a test
  checks its legs add up to the distance the itinerary shows.

## Owed by Atlas (proposed; this lane does not change Atlas)

For the Red Antler and every SilverStar venue, Atlas holds a name, a subtype
("pub") and coordinates, and nothing else. Passport therefore cannot verify:

1. **Opening hours** for SilverStar venues (already requested: M1185, M1264).
2. **What a venue serves and when** (dinner service, cuisine, whether it takes
   reservations). The Red Antler's own text is "cold beer and hot food".
3. **Visit duration** for venues (dinner currently assumes 90 minutes).
4. **Lights at SilverStar** with dates and viewing hours per display.
5. **Alias and "the" handling**: "Red Antler", "The Red Antler" and
   "SilverStar" / "Silver Star" should resolve to one record each.

Until they land, plans say "Atlas lists no opening hours for X — call before
you go" rather than implying a check.

## Not done

- A named venue is matched by its words, not fuzzily: a misspelling is "no
  such place" with others offered.
- Only parts the reader knows (dinner, lights, hot chocolate, ...) can name a
  venue. "Visit Silver Star Brewing" with no part word is not read.
