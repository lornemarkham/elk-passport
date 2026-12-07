# Go Have a Day — organic growth engine

**Status:** engineering foundation, M1431 (2026-12-07). Not a doctrine change:
it adds no product behaviour, only how the existing public pages are found,
shared and counted. Commercial use of any of it is gated by
`COMMERCIAL-STRATEGY.md`.

## Principle

Atlas understands; Passport inspires (doctrine §17). Growth comes from
**one reusable surface per kind of thing**, fed by Atlas, not from a site per
town or team. A page earns a search index entry (`src/lib/seo/indexable.ts`);
it is never given one for existing.

## What exists (measured 2026-12-07)

| Area                   | State                                                                                                                   |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| robots.txt / sitemap   | **Absent in production before M1431** (`/robots.txt` 404). Hockey alone had `/hockey/sitemap.xml`, undiscoverable.      |
| Place pages            | `/places/[id]`: server-rendered from Atlas; title + description only; no canonical, OG, JSON-LD; query-string variants. |
| Location discovery     | One reusable Atlas-backed page per place; `/discovery` and `?at=` towns are dynamic, not enumerable.                    |
| Ski                    | `/snow/silverstar` (+ `/explore`) public and rich; `/snow/mountains` index.                                             |
| Hockey                 | `/hockey`, games, standings, 32 team pages, own sitemap, canonical + OG already done well.                              |
| Seasonal               | `/christmas`, lights, advent, movies. Individual Christmas events are deliberately `noindex` (they expire).             |
| Shareable adventures   | `/invite/[token]`, `/adventures/join/[token]`, `/snow/join`: capability links, all `noindex` and now also disallowed.   |
| Returning visitors     | Account/boards/saved exist; no outbound re-engagement (email/push) beyond CourtQueue/Hockey push.                       |
| Analytics              | Vercel Web Analytics + Speed Insights, cookieless, query stripped. Server `measure()` for custom events.                |
| Partner/QR attribution | `/partners` is a concept page; `qrcode` is a dependency; no attribution existed.                                        |

## What M1431 shipped

1. `/robots.txt`: public product open; share links, boards, accounts, admin,
   APIs, per-person plans disallowed; both sitemaps declared.
2. `/sitemap.xml`: public front doors + every Atlas place passing
   `placeIsIndexable` (description ≥ 140 chars **and** ≥ 1 actionable fact).
   Automatic as Atlas enriches; revalidates every 6 h; degrades to the doors if
   Atlas is unreachable.
3. Place pages: canonical (no `?back=&on=&childAge=` variants), Open Graph
   (shared links get a title/description/picture), `robots` from the same
   predicate as the sitemap, schema.org `TouristAttraction` JSON-LD from Atlas
   fields only. Title brand corrected from "Passport" to "Go Have a Day".
4. `metadataBase` on the root layout.
5. **Partner / QR attribution:** `?src=<slug>&via=qr|card|share|link|email`
   (`src/lib/seo/attribution.ts`). One `landing` custom event with `src`,
   `via`, path. No id, no query, no referrer, no account join. `src` must be a
   `[a-z0-9-]{2,40}` slug; anything else is dropped. No partner registry: no
   claim is made about who is a partner. `attributedPath()` builds the links.

## Metrics (privacy-conscious; all aggregate)

| Metric                   | Where                                                      |
| ------------------------ | ---------------------------------------------------------- |
| Organic visitors, pages  | Vercel Web Analytics, filter referrer = search engines     |
| Indexed pages / coverage | Google Search Console + Bing Webmaster (owner: verify DNS) |
| Indexable place count    | `/sitemap.xml` URL count, a direct health number           |
| Core Web Vitals          | Speed Insights                                             |
| Partner/QR scans         | Custom event `landing`, grouped by `src` and `via`         |
| Share → join conversion  | `measure()` events at join (not yet emitted: see next)     |
| Returning visitors       | Web Analytics returning-visitor view (cookieless, approx.) |

Baseline for every number above is **zero or unmeasured on 2026-12-07**; the
first reading is due after Search Console is verified and a crawl completes.

## Not done / next

1. **Search Console + Bing verification and sitemap submission.** Needs
   Lorne (DNS/ownership). Until then the indexing result is unmeasured.
2. **Town pages** (`/places/in/[town]`): the highest-value next reusable
   surface: "things to do in Vernon", generated from Atlas, indexable only for
   towns with ≥ N indexable places and real editorial lead (the Christmas
   `?at=` machinery already resolves towns). Must not be built as a template
   with the town name swapped.
3. **Share → join events** and a per-adventure OG card, so shared adventures
   are counted and look right in messages.
4. **Partner QR generator** (`qrcode` + `attributedPath`) once a pilot partner
   exists; belongs to a shaping mission under COMMERCIAL-STRATEGY.md.
5. **Return path:** opt-in email/push for saved and seasonal re-engagement
   (privacy/consent decision, so a NEEDS APPROVAL item).
6. Hockey game-day pages are live data; indexing per-game pages should wait for
   evidence the team pages rank.
