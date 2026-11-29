# SilverStar — Atlas mountain integration (M1201)

Wires `/snow/silverstar` to Atlas's `mountain/1` routes (Atlas M1197, ADR 132).
Contract: Atlas `acceptance/silverstar-mountain/PASSPORT-CONTRACT.md`.

## What the page now reads

| Section                                                                     | Atlas route                                                 | Class                           |
| --------------------------------------------------------------------------- | ----------------------------------------------------------- | ------------------------------- |
| Snow (base, 24 h, 7 d, season), lifts/trails open, forecast, morning report | `/mountains/silverstar` → `live`                            | live, with `readAt` and `state` |
| Run difficulty split (resort's own ratings)                                 | `/mountains/silverstar` → `terrain.split`                   | static                          |
| Trail maps, webcams, parks                                                  | `/mountains/silverstar` (+ `/webcams` for camera freshness) | links only                      |
| Restaurants and bars near the village                                       | `/village?withinKm=2.5` (food, apres) + menu link           | corpus                          |
| 15 activities, rentals, lessons, services                                   | `/activities`, `/services`                                  | static, linked to the resort    |

Rules kept: every live number is shown with when it was read; `stale` says "as
of"; `unavailable` says Atlas has no reading; `0 of 133` is the resort's
count; maps, cameras and menus are links; a section Atlas does not answer says
so and nothing is substituted. Code: `src/domain/snow/mountainRead.ts`,
`src/app/snow/_server/mountain.ts`, `src/components/snow/MountainToday.tsx`.

## The coverage disconnect (food 2–3, après 4, activities 0 vs 14 dining and 15 activities)

Two different stores, which is why the numbers disagree:

- `/mountains/:id/village` counts **Discovery corpus records** within the radius.
  The corpus holds few SilverStar food places and no activities.
- The 14 dining venues, 11 menu PDFs and 15 activities are Atlas's **static
  mountain directory** (`data/mountains/silverstar.json`). `/activities` serves
  the 15. **No route serves the 14 dining venues as a list**: only the few that
  match a corpus record appear in `/village`, carrying `resortDirectory`.

So the 14 venues cannot reach Christmas or ordinary Discovery from Passport,
and Passport must not mint them (Atlas owns knowledge). The fix is Atlas's.

### Request to Atlas

1. Add `GET /mountains/:id/dining` (the 14, with `listedByResort`, `page`, `menus`).
2. Mint Place records for the directory's dining venues and the activity
   operators (Red Antler, Town Hall, Bulldog Grand Café, La Plata, The Den,
   D'Argento, Bugaboos, Francuccino's, Paradise Camp, Tube Town Café & Bar,
   Bear Bites) with their points, so they enter `/discovery/candidates`.
   Christmas and ordinary Discovery then find them with no Passport change.
3. Then `/village` counts rise by themselves and the page's "the resort lists
   more than Atlas holds yet" line (`VillageSection`) can be removed.

## Verified without production

Local stand-in `scripts/critic/mountain-mock.mjs` serves Atlas's real contract
samples; `e2e/snow-silverstar-page.spec.ts` (`E2E_MOUNTAIN=1`). Production
verification needs the shipped page and is not claimed here.
