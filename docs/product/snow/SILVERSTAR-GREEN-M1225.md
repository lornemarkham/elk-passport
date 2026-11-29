# SilverStar green in production (M1225, 2026-11-29)

## Reconciliation

| Ref                               | Sha     | State                                                                             |
| --------------------------------- | ------- | --------------------------------------------------------------------------------- |
| `ship/snow-m1194`                 | 803a85a | In production (ancestor of prod 4afd9f3)                                          |
| `ship/silverstar-m1206`           | c7e7560 | In production (runner shipped 07:29Z)                                             |
| `ship/snow-m1209`                 | 4253d04 | In production (runner shipped 07:35Z)                                             |
| `ship/snow-m1214`                 | 2485328 | In production (runner shipped 07:51Z as 4afd9f3)                                  |
| `ship/snow-standalone`            | cb85556 | In production (ancestor)                                                          |
| `archive/ship-snow-standalone-rc` | 443ef4a | Orphaned on purpose: an earlier standalone RC, superseded by the shared-days work |

No unfinished implementation was found on any of them.

## What production showed before this change

- Atlas `mountain/1` is answering in production: base, 24 h, 7 days, season,
  lifts and trails, five-day forecast, 134 rated runs, five trail-map PDFs and
  ten resort cameras. Spot-checked against skisilverstar.com: Atlas's 08:13
  reading agreed with the resort's report of that time; the resort published a
  new report at 08:25 (base 38 cm, 1 of 10 lifts, the gondola), which the page
  labels by age rather than hiding.
- **Defect:** the season card said "Opening day Fri, Nov 27" while the live
  reading on the same page, and the resort's own hours page, said
  **December 4 (tentative)**. SilverStar had moved its dates (Nordic from
  November 20 to 25 too) and dropped its "Currently Closed" line. The Plan
  tab offered a past "opening weekend" from the same stale fact.

## The fix

- `resorts.ts` re-read from the hours page on 2026-11-29: Alpine Dec 4, Nordic
  Nov 25. The status line is gone because the page no longer says it.
- `openingDay()`: when the live reading names a different `YYYY-MM-DD` than
  the published one, the live date leads and the card says the date moved. A
  resort can move its date again without the page contradicting itself.
- The live line reads "Alpine opening Fri, Dec 4 (tentative)" instead of an
  ISO date.

## Latency and Suspense streaming

Ten sequential GETs of `https://gohaveaday.com/snow/silverstar` before the change
(16:1xZ): TTFB p50 0.39 s, max 0.67 s; total p50 0.47 s, max 0.75 s. Atlas reads
are cached for two minutes and each one stops waiting after 2.5 s (M1214).

**Decision: no Suspense streaming.** No latency floor is left to remove, and
streaming would add a loading state to a page that already arrives in under a
second. Revisit only if a measured p95 goes past 1.5 s.

## Not on the page (and not invented)

- No photos: Atlas serves camera image URLs but marks every one
  `use: "link-only"`, and serves none for the mountain or its venues. So the
  cameras link out to the resort's own pages, and the page has no `<img>`.
- No in-page map: the trail maps are the resort's PDFs, linked.
