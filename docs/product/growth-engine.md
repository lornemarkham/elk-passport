# Go Have a Day — organic growth engine

**Status:** engineering foundation, M1431 (2026-12-07). Not a doctrine change:
it adds no product behaviour, only how the existing public pages are found,
shared and counted. Commercial use of any of it is gated by
`COMMERCIAL-STRATEGY.md` (GB-2026-12-07-001 and -002).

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

## What M1433 added (2026-12-08)

1. **Town pages** `/places/in/[town]` (`src/domain/towns/townPage.ts`): one
   reusable page for every town in `MUNICIPALITIES`, composed from
   Discovery's cached Atlas pool. A thing is on a town's page only if Atlas's
   own `geography.locality` says it is in that town (observed or derived;
   never a Passport radius), so a place appears on one town page, not five.
   Listed: Places and Organizations with a description of at least 140
   characters; no events (they expire), no beds, no RV parks, one record per
   name. Shelves are Discovery's own intents. The page leads into
   `/discovery?at=<town>` and, in the Christmas season, `/christmas?at=<town>`.
   **Indexable only** with ≥ 12 things across ≥ 3 kinds of day **and** a
   written, sourced lead in `src/domain/towns/editorial.ts`; the sitemap uses
   the same predicate. SilverStar has no town page: its village guide is that
   page (`TOWN_ELSEWHERE`).
   Measured on the production pool (10,013 candidates, read from
   gohaveaday.com/discovery 2026-12-08): Vernon 68 things (4 outside, 1 farms,
   7 culture, 25 eat, 31 more), **indexable**; Kelowna 52 and Vancouver 231
   pass the count but have no lead yet, so stay `noindex`; every other town
   is under 12. To index another town, write its lead with sources.
2. **Share → join counting**: `Share: link made` and `Share: joined`
   (`src/lib/seo/share.ts`), with `surface` (adventure | board) and the
   adventure's declared kind (`other` for anything undeclared). Never a token,
   id, title or name. Emitted by the core adventure and board invite routes.
   Hockey keeps its own `Hockey: invitation accepted`; Snow, conference and
   Date Night's own join paths are not yet counted.
3. **Invitation cards**: `/adventures/join/[token]` and `/invite/[token]`
   unfold in messages as "Join a Snow Day on Go Have a Day": the kind only,
   for a link that still works, never the title, places, date or members.
   Link-preview bots that honour robots.txt (Twitterbot, Slackbot, Discord,
   LinkedIn) may read those two landings and nothing else private.
4. **Search Console / Bing tag without DNS**: set `GOOGLE_SITE_VERIFICATION`
   and/or `BING_SITE_VERIFICATION` in the Vercel production environment and
   the root layout renders the meta tags (`siteVerification`). Owner action.

## Metrics (privacy-conscious; all aggregate)

| Metric                   | Where                                                      |
| ------------------------ | ---------------------------------------------------------- |
| Organic visitors, pages  | Vercel Web Analytics, filter referrer = search engines     |
| Indexed pages / coverage | Google Search Console + Bing Webmaster (owner: verify DNS) |
| Indexable place count    | `/sitemap.xml` URL count, a direct health number           |
| Core Web Vitals          | Speed Insights                                             |
| Partner/QR scans         | Custom event `landing`, grouped by `src` and `via`         |
| Share → join conversion  | `Share: joined` ÷ `Share: link made`, by `kind`            |
| Town pages indexed       | `/sitemap.xml` `/places/in/` count (1 at M1433: Vernon)    |
| Returning visitors       | Web Analytics returning-visitor view (cookieless, approx.) |

Baseline for every number above is **zero or unmeasured on 2026-12-07**; the
first reading is due after Search Console is verified and a crawl completes.

## Not done / next

1. **Search Console + Bing verification and sitemap submission.** Needs
   Lorne: either a DNS record or the env tokens above. Until then the
   indexing result is unmeasured.
2. **More town leads**: Kelowna and Vancouver already pass the count; each
   needs a written, sourced lead to be indexed. North Okanagan towns other
   than Vernon need more Atlas coverage first (Coldstream 6, Armstrong 5,
   Lumby 1, Enderby 1): an Atlas acquisition question, not a Passport one.
3. **Partner QR generator** (`qrcode` + `attributedPath`) once a pilot
   partner exists; belongs to a shaping mission under COMMERCIAL-STRATEGY.md.
4. **Return path:** opt-in re-engagement, designed in
   [`re-engagement.md`](re-engagement.md); building it needs Lorne's approval.
5. Hockey game-day pages are live data; indexing per-game pages should wait for
   evidence the team pages rank.
