# Markets beyond BC — Denver and Utah

**Status:** built, M2209 (2026-12-21). Owner brief: _P1 — GO HAVE A DAY: United
States market launch_. Doctrine entry: §12, "A new market is shown only as far
as Atlas holds it".

> **Update 2026-12-22 (M2211):** guides and day itineraries for both markets now
> exist from sourced pages, not Atlas: see [GUIDES-M2211.md](GUIDES-M2211.md).

## What Atlas holds, measured (not assumed)

Read from the production Discovery corpus on 2026-12-21 (10,842 records, no
credentials; recipe below):

| Atlas area     | Events | Places | Organizations | Activities | With the event's own picture |
| -------------- | -----: | -----: | ------------: | ---------: | ---------------------------: |
| Denver         |    384 |      0 |             0 |          0 |                          321 |
| Park City      |     74 |      0 |             0 |          0 |                           66 |
| Salt Lake City |      1 |      0 |             0 |          0 |                            1 |

(Atlas's Salt Lake mission 1015 staged 3,187 OpenStreetMap places and asked
for a go-ahead to write about 300 curated ones; none are in the served corpus.)

**So the honest product today is _what's on_.** Today, this weekend, the next
30 days and what is running, for Denver and for Utah (Park City, with Salt Lake
City's one event). Everything the brief lists beyond that — date night, family
adventures, ski days, road trips, sports and game days, food and drink, complete
day itineraries — needs places Atlas does not hold. Those are **not offered**;
the page lists each as "not yet" with the number behind it.

## What was built

| Piece                           | Where                                                                                                                                                     |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Market model + coverage gate    | `src/domain/markets/markets.ts` (`composeMarket`, `marketIsLive`, `marketNear`)                                                                           |
| Sourced editorial leads         | `src/domain/markets/editorial.ts`                                                                                                                         |
| `/markets`, `/markets/[market]` | `src/app/markets/` — 404 when Atlas holds fewer than 12 dated events; `noindex` without a sourced lead, ≥ 12 events and ≥ 3 venues                        |
| Sitemap                         | `src/app/sitemap.ts` lists a market only if `indexable`                                                                                                   |
| A door for a visitor near one   | `src/components/markets/MarketDoor.tsx` + `/api/markets/near`: one line on Discovery for a visitor near Denver, Salt Lake City or Park City; nothing else |
| Prospect list generator         | `scripts/markets/prospects.mjs`                                                                                                                           |
| Marketing kit (per market)      | `docs/marketing/markets/`                                                                                                                                 |

**Capabilities turn on by themselves.** Each non-event capability needs ≥ 12
described Atlas records of the right kind in that market (`MIN_CAPABILITY_RECORDS`,
by Discovery's own intents). When Atlas gains Denver restaurants, "Eat & drink"
flips from "not yet" to available on its own; no flag is edited.

## Decisions made (reversible)

1. **Dates, never clocks.** Atlas stores one instant in one timezone and loses
   the publisher's offset (`eventTime.ts`). 457 of the 459 US events are stated
   _dates_, which are the fact. A page prints no hour and sends the reader to the
   organiser for it. Days are counted in `America/Denver`.
2. **A run is not tonight.** A multi-day event is "Running now", never "Today".
3. **No Discovery picker change.** The location picker (ADR 020), Day Builder,
   Christmas planner and conference form all read `DISCOVERY_TOWNS`. Adding
   Denver there would offer a US start to planners that have no US places to
   build a day from. HYPOTHESIS: do it when Atlas holds Denver places; to reverse
   nothing is needed. Until then US visitors reach the markets by the one-line
   door and `/markets`.
4. **Utah is one market across Atlas's two areas** (Park City, Salt Lake City).
   Park City holds 74 of its 75 events and the lead says so.

## Named conflict, not resolved

- §7 and ADR 020 say where a person is should shape every experience. For a
  Denver visitor it does not yet: the approximate-region endpoint still answers
  the Vernon launch region for anyone outside covered BC towns. Fixing that
  properly is the picker change in decision 3, which waits on Atlas.

## Atlas asks (an Atlas mission, not Passport's)

1. Write Salt Lake City / Wasatch Front places (mission 1015's 3,187 staged
   records; ~300 curated first), and acquire Denver / Front Range places,
   restaurants, trails and ski areas. Without these only "what's on" can exist.
2. Park City is the Utah ski story (Park City Mountain, Deer Valley). Atlas has
   no `mountain/1` record for either, so no Snow Day mountain page exists. That
   is the single most valuable Utah record.
3. Event timezone: carry the publisher's offset (Atlas's own known debt).
4. The venue pictures on US events are the event listing's own; the tourism
   boards' rights to republish them are Atlas's image-policy question (ADR 126).

## Refreshing the numbers

```
node ~/scratch/m817/tools/prod-corpus-discovery.mjs corpus.json https://gohaveaday.com
node scripts/markets/prospects.mjs corpus.json Denver
node scripts/markets/prospects.mjs corpus.json "Park City,Salt Lake City"
```

## Verified

- Unit: `src/domain/markets/markets.test.ts` (14).
- Rendered against the production corpus on a local stand-in Atlas (port 3123),
  production build on 3124: `/markets` 200; `/markets/denver` 200, `index`;
  `/markets/utah` 200, `index`; `/markets/nowhere` 404; sitemap lists both.
- Not done: Playwright spec (needs the Atlas mock fixture to carry US events),
  a live-production check (not deployed from this checkout), search-console
  submission (owner action; see `growth-engine.md`).

## Release status (M2218, 2026-12-22)

- Markets (M2209/M2211, 58411c5) built and deployed as
  `dpl_Ex6mvn9Qx7VM3LYRA9wk8bb3ovyg`, then rolled back: the production smoke
  check got no answer for `/` and `/discovery` within its 20 s per-URL timeout
  for 3 minutes. Production stayed on 7db7539, and `/markets/denver` is 404 live.
- Markets do not change the server path of `/` or `/discovery`. 7db7539..58411c5
  leaves `src/app/page.tsx`, `src/app/layout.tsx`, `src/app/discovery/` and the
  middleware unchanged. On Discovery it adds only `MarketDoor`, a client
  component that fetches `/api/markets/near` after hydration. For a visitor
  outside Denver/Utah, that route answers `null` without reading Atlas. The
  pages that failed changed from one smoke round to the next (round 1: `/` and
  iamoctober.com; round 2: `/`, `/discovery`, `/christmas` and iamoctober.com; round 3: `/` and
  `/discovery`), and `/christmas` and iamoctober.com are untouched by the diff.
  That fits the known post-deploy cold corpus fill (24–57 s) rather than a
  regression from this release.
- The release runner never retries a commit that failed. Only a new commit or a
  person promoting the deployment in Vercel moves production forward.
