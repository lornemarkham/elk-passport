# Christmas movies: Canadian streaming availability (M1078)

Built into the existing movies redesign (M1075), not beside it.

## What a visitor sees

- Every film card, the featured film and the "Watch tonight" panel say where the film can be watched **in Canada**, in five kinds that never blur: _Included with a subscription_, _Free with ads_, _Free_, _Rent_, _Buy_.
- Provider logos (TMDB-hosted; hidden if one fails to load, the name is always printed).
- "Checked Nov 23" on every answer. Older than 3 days: "Last checked … this may have changed". Older than 14 days: no claim, "too old to rely on".
- A film we could not check says **Availability not confirmed**. A film whose Canadian listing is empty says **No Canadian streaming, rental or purchase listed**. A US-only listing is never shown (only `results.CA` is read).
- "Streaming in Canada now" shelf and an "Only films I can stream or watch free" filter on movie night, shown only when something is confirmed.
- Advent: the movie-night, wrap-and-watch and Christmas Eve box ideas open movie night already filtered to what streams, with the family's "who".

## Source and terms

Passport has no feed of its own. Investigated:

| Source                                                                   | Canada           | Verdict                                                                                                                                                                                                |
| ------------------------------------------------------------------------ | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **TMDB watch providers** (`/movie/{id}/watch/providers`, JustWatch data) | yes, region `CA` | **Used.** Needs `TMDB_API_KEY`; attribution to TMDB/JustWatch required (shown in the page footer); logos allowed with that credit. **Commercial use needs TMDB's commercial terms: owner to confirm.** |
| JustWatch direct                                                         | yes              | No public API; partner-only. Scraping is against its terms. Its Canadian search stays as the fallback link.                                                                                            |
| Streaming Availability (RapidAPI), Watchmode                             | yes              | Paid or key-gated alternatives. The parser is the only part that would change.                                                                                                                         |
| Netflix / Prime / Disney+ / Crave / Apple                                | n/a              | No public catalogue APIs.                                                                                                                                                                              |

TMDB gives one title-specific Canadian link per film (its watch page, which hands off to JustWatch). It gives **no per-service deep links**, and Passport does not construct any: a guessed Netflix URL is a dead end.

## Behaviour without a key

No `TMDB_API_KEY`: nothing is requested, every film is "not confirmed", and every card still links to JustWatch Canada's search for the exact title and year. **Setting `TMDB_API_KEY` (a v3 key or v4 read token) in Vercel is what turns real availability on.**

## Code

- `src/domain/christmas/streaming/model.ts` the kinds, wording, freshness rules (pure).
- `tmdb.ts` Canada-only parser, exact title and year match (no match is unknown, never a guess), fetcher.
- `service.ts` six-hour per-instance cache, last good answer kept on failure, 3 s page deadline.
- `src/components/christmas/movies/Where.tsx`, `ProviderLogo.tsx`; `page.tsx` wiring; Advent `movies` ideas.
- Tests: `streaming.test.ts`, `advent.test.ts`, `e2e/christmas-movies-and-list.spec.ts` (mock mode: `E2E_TMDB_MOCK=1` with `e2e/support/tmdb-mock.mjs`, started with `TMDB_API_KEY=mock-key TMDB_API_BASE=http://127.0.0.1:3149`).
