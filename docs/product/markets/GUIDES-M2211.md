# Market guides and itineraries (M2211, 2026-12-22)

Owner brief: _P0 — GO HAVE A DAY: growth and market launch_. Builds on
[README.md](README.md) (M2209: what's on, from Atlas). Doctrine §12, "Sourced
guides where Atlas has no places yet".

## What shipped

| Piece                                                               | Where                                                                       |
| ------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Stops (name, fact, quote, page, read date)                          | `src/domain/markets/content/stops.*.json`                                   |
| Guides and itineraries (a person's leads and order)                 | `src/domain/markets/guides.data.ts`                                         |
| Model, checks, indexability                                         | `src/domain/markets/guides.ts` + `guides.test.ts`                           |
| Pages                                                               | `/markets/<market>/guides`, `/markets/<market>/guides/<slug>`               |
| Share (phone sheet, text, email, copy; `src=guide-share&via=share`) | `src/components/markets/ShareBar.tsx`                                       |
| Returning visitor (one word in the browser; no account)             | `src/components/markets/RememberMarket.tsx`                                 |
| Sitemap                                                             | `src/app/sitemap.ts` (`guidePages`), same predicate as each page's `robots` |
| Marketing drafts, venue prospects                                   | `docs/marketing/markets/batch-1/`                                           |

## How the facts were sourced

1. Four research passes fetched Wikipedia pages (no venue sites; `officialUrl` is
   null everywhere, deliberately).
2. The passes' quotes came from a summariser and were **not trusted**: every
   quote was checked as a substring of the page's own extracted text. 97 of 127
   passed; the rest were dropped. Numbers in a fact that the page lacked were
   removed (addresses on four stops). Stops the pages say have closed were dropped.
3. Duplicates removed; 96 stops remain (Denver 55, Utah 41; see
   the JSON for the exact set).

## Counts against the brief (honest)

| Brief target           |                             Delivered | Why not more                                                  |
| ---------------------- | ------------------------------------: | ------------------------------------------------------------- |
| 100 destination guides |                             19 guides | each guide is only as good as its sourced stops; 96 stops     |
| 100 day itineraries    |                        16 itineraries | same, and an itinerary needs stops that belong together       |
| 30 marketing assets    |                             48 drafts | not posted or sent                                            |
| 50 qualified prospects | 61 venues (≥ 2 upcoming Atlas events) | from Atlas's event listings; contact only via public channels |

Reaching 100/100 needs Atlas to hold places (restaurants, trails, mountains) or a
funded sourcing pass from official pages. See Atlas asks in [README.md](README.md).

## Not built, and why

- **Email signup.** Collecting addresses is personal data (PROTECTED, CLAUDE.md).
  Needs the owner's approval and a consent/unsubscribe design. Share-by-text and
  by-email use the visitor's own apps and store nothing.
- **Paid campaigns, outreach, host mailings.** Drafts only; nothing sent.
- **Hotel/Airbnb host portal.** The offer is a QR/link tagged `?src=<host-slug>`;
  no registry exists, and none is implied (`attribution.ts`).

## Measuring

`landing` events carry `src`/`via` (`growth-engine.md`). Compare `src=guide-share`
(shares that brought a visit), `denver-launch`, `utah-launch`, per host slug.
Page-level views are in Vercel Web Analytics. Nothing is joined to a person.

## M2256 (2026-12-22): business, after work, ski, Park Meadows

- 34 more sourced stops (`stops.denver-south.json`, `stops.utah-wasatch.json`):
  Lone Tree, Highlands Ranch, Centennial, Greenwood Village, DTC, Boulder,
  I-70 ski areas, Sandy, Draper, Lehi, Provo, Wasatch resorts, national parks.
  Method as above: Wikipedia REST summary, quote is a verbatim run of the page.
- 15 new guides/itineraries, new theme "Business & after work".
- `/markets/denver/near/park-meadows`: stops sorted by straight-line distance
  from 10350 Park Meadows Drive (public business address), guides that touch the
  area. No drive times (not backed by data).
- Not done: tennis venues (none sourced), restaurants (Atlas has none), Utah
  origin page, Atlas verified geography (Atlas ask unchanged: places for both markets).
- Verified on a production build (port 3125, Supabase placeholders), Pixel 7
  emulation: near page, guide tap-through, sources, no overflow, 44px targets.
