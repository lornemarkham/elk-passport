# Market launch kits — rules before copy

Kits: [Denver](denver.md) · [Utah](utah.md). Built 2026-12-21 (M2209) from
the production Atlas corpus that day. Product facts and gaps:
[`docs/product/markets/README.md`](../../product/markets/README.md).

## What we may say

Go Have a Day in Denver and Utah is **a guide to what's on**: dated events,
by day, with the venue, read from the cities' and venues' own listings. That
is all that is true today.

**Do not say** (Atlas holds no places there): best restaurants, date night
spots, family itineraries, ski day plans, road trips, "your complete day in
Denver". Do not imply a partnership, endorsement or official status with any
venue, team, resort or tourism board — none exists (doctrine §10, local
favourites: _editorial, never partner without permission_).

**Every dated claim is a snapshot.** Event lists below are as of 2026-12-21
and must be refreshed from `/markets/<market>` on the day they are posted.
Atlas states dates, not hours: say "check the venue for times".

**Pictures.** Do not reuse an event's photograph in a post. It is the
organiser's or tourism board's; rights are Atlas's open policy question.
Use the Go Have a Day page link and let the preview draw itself (it is text-only).

**Voice.** Plain fact first, friendly, a little cheeky, never corporate
(`src/lib/voice.ts`, doctrine §16). Not production strings: tune them.

## Batch 1 (M2211)

[`batch-1/assets.md`](batch-1/assets.md): drafts, one social post per live
guide plus announcement, press, host, tourism and venue packages.
[`batch-1/venue-prospects.csv`](batch-1/venue-prospects.csv): venues Atlas read
from public listings. The "do not say" list above is **relaxed only for what the
guides actually hold**: a guide may be called a date-night _idea_, a family
_idea_, a ski _day_ or a road _trip_, because each lists sourced stops. It still
may not call anything the best, quote a price or hour, or name a restaurant.

## Tracking

Use `?src=<slug>&via=qr|card|share|link|email` on every link
(`src/lib/seo/attribution.ts`), e.g. `/markets/denver?src=denver-launch&via=share`.
`src` must be `[a-z0-9-]{2,40}`. No personal data is recorded.

## Order of work

1. Owner verifies Search Console (see `docs/product/growth-engine.md` §Not done).
2. Post the launch note; start with the weekend post (it is the product).
3. Venue outreach only from each venue's own public channels; no scraped
   personal contacts.
