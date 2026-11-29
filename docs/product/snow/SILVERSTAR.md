# SilverStar — Snow's flagship mountain

**Owner brief:** "SESH WARS — SILVERSTAR SHOWCASE" (mission 1188, 2026-11-28).
**Where:** `/snow/silverstar`, linked from Snow's front door (`/snow`).
**Code:** `src/app/snow/silverstar/page.tsx`, `src/domain/snow/silverstar.ts`
(shelves, with a test), `src/components/snow/ShareMountain.tsx`. Everything
else is reused: `resortFacts` (published facts), `atlasNear` (Atlas picks),
`favouritesOnMountain` (Long John's), `ResortFactsCard`, the Sesh Wars demo.

## What a crew sees, top to bottom

1. **Start a snow day here** → `/snow/new?mountain=silverstar`. The
   Sesh Wars button and a share button sit beside it. Share uses the phone's
   share sheet, else copies the link.
2. **The season, as SilverStar published it.** Opening day, lift hours and
   the resort's status are quoted and dated, labelled STATIC, and marked old
   after 14 days. Passport does not read the live status: the resort's
   Lifts & Trails status is rendered in the browser and is not readable here.
3. **After the lifts.** Long John's Pub, the local favourite (_Local favourite
   · our pick_), with its line, hours (confirmed or why not), directions and
   its page.
4. **Around the mountain.** Atlas places in shelves: Lunch & cafés, Après,
   Events, Family, Tubing, Skating, Snowshoe & Nordic. On-mountain first,
   then nearest, four per shelf, with Atlas's total. A shelf Atlas holds
   nothing for says so. If Atlas does not answer, the page says that and
   lists nothing.
5. **Sesh Wars at SilverStar.** Says plainly that SilverStar's park is not
   published in a form Passport can read, so no feature is listed for clips
   there. Links to the SilverStar demo and to the real page.
6. **Christmas in Silver Star village** → `/christmas?at=silverstar`.
7. The resort's own pages (conditions, hours, events, dining, tickets) as
   external links.

## Verified

- `npx vitest run src/domain/snow/silverstar.test.ts` (3 tests).
- `npx tsc --noEmit`, `npx eslint` on the changed files, `prettier --write`.
- Phone render (Pixel 7 viewport) at `localhost:3120` with placeholder
  Supabase env and no Atlas: hero, season card and buttons, no horizontal
  overflow. The Atlas shelves were not rendered locally (Atlas unreachable).

## Limitations, named

- **Published status is old.** The resort facts were checked 2026-11-08 and
  say "Currently Closed"; the resort's opening day was 2026-11-27. The card
  says so. Refreshing it needs a reader for the resort's live status, which
  Passport does not have.
- **No SilverStar park.** Sesh Wars cannot list a feature here until one is
  published in a readable form or a moderator approves one (SESH-WARS.md §5, §9.5).
- **Sesh Wars is not switched on in production** until
  `sesh-wars-migration.sql` is applied. The real page says "warming up" and
  offers the demo. Applying SQL to production needs Lorne's approval.
- **Atlas food near SilverStar is thin.** Atlas's picks are the source; the
  shelves show what it holds and no more. See the acquisition request on the page.
