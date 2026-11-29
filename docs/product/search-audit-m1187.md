# Ordinary GoHaveADay search — audit (M1187, 2026-11-29)

Method: `src/lib/ai/ask/categories.eval.test.ts` reads each word with the real
reader and answers it from a saved Atlas body
(`ASK_CORPUS=docs/product/christmas/verification/atlas-candidates-2026-11-14.json.gz`,
6,426 candidates, 6,034 in the default feed). No distance is applied, so rank
order is Atlas-evidence order, not nearest-first. Production was not probed.

## Worked before

restaurants, cafes/coffee, pubs/bars, breweries, wineries, skiing, skating,
markets, live music, movies, museums, spa, golf, kids. Atlas holds ~1,320
restaurants, ~600 cafés (5 spellings), ~190 bars/pubs, 221+ plain events.

## Missed — fixed in this change

| Said                                   | Before                                                       | Now                                                                                     |
| -------------------------------------- | ------------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| winter, snow, winter adventures        | "I didn't catch…" / "Something adventurous" (lakes, beaches) | Winter adventures (any of skiing, snowboarding, snowshoeing, nordic, sledding, skating) |
| pizza, sushi, burgers, Italian food, … | unread                                                       | Restaurants                                                                             |
| bakery, pastry                         | generic Eat & drink                                          | Coffee & cafés (subtype already included bakery)                                        |
| things to do, what to do, activities   | "I didn't catch…"                                            | "A few ideas to start"                                                                  |

## Still open (not fixed; each needs an owner call or an Atlas change)

1. **Cuisine is not evidenced.** "pizza" returns every restaurant, because
   Atlas subtypes (`pizza_restaurant`, `sushi restaurant`) are not queried by
   dish. A real answer needs the reader to rank by subtype/title words.
2. **Subtype hygiene in Atlas.** The same kind arrives as `cafe`, `café`,
   `coffee shop`, `coffee_shop`, `coffeehouse`; `Bar`/`bar`, `Pub`/`pub`;
   `art gallery`/`art_gallery`. Passport's regexes absorb most; Atlas should
   normalise (Atlas mission).
3. **Winery answers include a tourism board and a tour company** ("Tourism
   Kelowna", "Cheers! Okanagan"); skating includes "SilverStar [bike resort]".
   Ranking rewards breadth of affordances over fit.
4. **Winter ranking** puts a rail trail and a lake ahead of ski hills for
   "winter"; "skiing" itself ranks correctly. Needs a fit-weighted rank.
5. **"patio", "late night", "kid-friendly restaurants"** have no evidence in
   the activity taxonomy (amenities are not subtypes).
6. **Events**: "events this weekend" resolves to the next Saturday and reads
   as "today" on a Saturday; no Sunday. Far-away events (Burnaby, White Rock)
   lead when no origin is known.
7. **Homepage `?ask=` is read at mount**: a soft navigation to
   `/discovery?ask=…` from the homepage does not answer. The showcase uses a
   full navigation for its Discovery door; the root cause is unfixed.
8. **Baseline e2e is red here**: 11 of the Discovery one-search / natural-
   sentence specs fail identically on d5f905f (dated October fixture vs a
   November clock), so they cannot catch regressions in this environment.
