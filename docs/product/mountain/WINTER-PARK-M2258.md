# Winter Park (M2258): the third mountain on the shared template

`/snow/winter-park`, one entry in `src/domain/mountain/destinations.ts` plus a
four-line page, as doctrine §10 says. Nothing here is a live fact: snow, lifts
and village listings are Atlas's, read live; Atlas has no Winter Park reading
until its own mission (M2257) lands, and the page says "Not reported", never a
guess.

## What this added to the template (all reusable)

- `timeZone` per destination (Winter Park `America/Denver`): the day, "now" and
  event clock times (`localDay`/`statedDay`/`stopFrom` take a zone; the plan
  route and scopes carry it).
- `units` per destination: Atlas's centimetres read as inches for Colorado
  (`src/domain/mountain/units.ts`), applied to every depth on the page.
- `highlights` → **Find your terrain** (client chips by mood, resort wording
  plus source page) in the Lifts & runs view.
- `transit` → **Winter Park Express** card (resort-published lines, Amtrak link)
  in the Stay view.
- Lift hours: weekday/weekend split and a start date (`weekendFrom`, `since`).
- Three openly licensed photographs (CC BY / BY-SA), credited on the page.

## Resort facts, read 2026-12-22 from winterparkresort.com

Season Nov 13 2026 to Apr 18 2027 (subject to weather); Mary Jane opens Dec 19;
lifts Dec 5 to Apr 4: Mon–Fri 9–4, Sat–Sun 8–4; Winter Park Express Dec 10 to
Apr 4, Thu–Sun, 7:00 am from Denver, 4:35 pm back. No price is stated.

## Not done here

Sesh Wars for Winter Park (needs a park catalogue and a `SESH_MOUNTAINS` entry,
shared contract; queued as M2259). A village guide (`guide`) and Discovery
named-place (`discoveryAt`) wait for Atlas's Winter Park records.
