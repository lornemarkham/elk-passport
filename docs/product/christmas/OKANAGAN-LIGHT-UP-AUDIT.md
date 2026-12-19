# Operation Light Up the Okanagan: audit (read 2026-12-15 from production)

Source: `GET https://gohaveaday.com/christmas/api/lights` (public, anonymous),
plus the code. Pending, rejected and hidden submissions are **not visible
without the administrator sign-in**, so those counts were not read (below).

## 1. Community submissions (production)

| Measure                                          | Count                              | How known              |
| ------------------------------------------------ | ---------------------------------- | ---------------------- |
| Published map locations (all kinds)              | 30                                 | public API             |
| of which researched seeds (ours, sourced, dated) | 17                                 | ids `seed-*`           |
| of which community submissions, approved         | **13**                             | ids `pin-*`            |
| Approved community submissions with a photograph | 13 of 13                           | `hasPhoto`             |
| Pending approval                                 | **not read**                       | admin only (see below) |
| Rejected                                         | **not read**                       | admin only             |
| Test data                                        | not separable from the public view | see note               |

Approved community pins by town: Silver Star 9, Vernon 2, Coldstream 1,
Kelowna 1. **Lumby 0, Armstrong 0, Lake Country 0 community pins.** Eleven
are named only "Silver Star", "Lit up house" or "Christmas lights in
Vernon": the default names. They should be renamed in the review screen.
Twelve of the thirteen are homes (residential).

I cannot tell test from real here: no submitter identity is public, by
design. In the review screen each item shows its submission date; anything
dated before 2026-11-22 (community launch) is likely a test.

**Where Lorne reviews and approves:** sign in with an `ADMIN_EMAILS` account,
open `https://gohaveaday.com/christmas/lights/review`. Queues: Removal
requests, Pending, Published, Hidden, Rejected. Each shows the photo,
location, description and date, with Approve / Reject (with reason) / Edit /
Hide / Delete. The exact pending, rejected and test counts are the queue
chips at the top of that page. A signed-in admin also sees "Administration ·
N waiting" on `/christmas/lights`.

## 2. The map, against Christmas 2026

- The map draws light displays only; events and markets are on the Discover
  page. Anything not confirmed this season is drawn dim and kept out of
  tours (`markerFor`, `buildTour`). Nothing historical is recommended as lit.
- Researched seeds with `lastConfirmed: 2025` or older and no 2026 source:
  **Coldstream Community Christmas Light Up** (2025-12-07), **Carnival of
  Lights, Spirit Square** (last source 2022), Sparkling Hill market, and the
  four Kelowna items. They stay dim; they are not shown as on tonight.
- Seeds whose 2026 dates have passed (Frostival, Sleigh All Day, Yuletide,
  Armstrong Light Up, Farmstrong markets, SilverStar Light Up) report
  `running: over` and drop out of tonight's lists.
- Coverage gaps, by town: Lumby, Armstrong, Lake Country have **no
  confirmed 2026 light display**. Not invented. Coordination with Atlas is a
  request, not something this lane can do: see Limitations.

## 3. Submitting from a phone

Already built (`/christmas/lights/pin`, no account): location (GPS, pin,
address search), required street photo, kind, description, no-faces/plates
tick, moderation queue, removal request, honeypot, minimum time, rate and
pace limits, no links. **Added today:** an optional "When are the lights
on?" field (the server already stored hours).
Not built: automated face or plate detection (the tick plus moderator
review is the control); an owner-consent step for private homes was removed
by the owner's 2026-11-22 decision (COMMUNITY-LAUNCH.md) and was not
reinstated.

## 4. Adventure

Already: near-me map, Build My Lights Tour with a time budget (30 min to
all evening), route and stops, save favourites, shareable tour link,
Directions per stop. **Added today:** "Share the map", "Share on Facebook"
and "Hot chocolate nearby" on `/christmas/lights`. Hot chocolate is a
Google Maps search around the chosen town, not a curated list: no venue is
claimed to be open.

## 5. Voting and sharing

Ratings and reactions exist (ratings need sign-in, one per account per
display per season, rank by Bayesian average). Sign-in is the abuse control.
The page has Open Graph tags and a generated image, so a pasted link
previews on Facebook.

## Limitations

- No production credentials here: pending/rejected counts unread; the
  deployed result of this change is not yet verified (runner ships it).
- Final-push audit of every Christmas page through Dec 25 was not done.

## 5. Follow-up (M2082, 2026-12-18)

- **dc6986e is live.** It is an ancestor of `origin/main`, and the rendered
  production `/christmas/lights` carries "Share the map", "Share on Facebook"
  and "Hot chocolate nearby".
- **Atlas request written:** `ATLAS-REQUEST-LIGHTS-2026.md` (Lumby, Armstrong,
  Lake Country, East Hill; nothing invented).
- **Unconfirmed seeds (decision, HYPOTHESIS):** keep Coldstream 2025 and
  Spirit Square as they are. Both already show dim, `running: over` or unknown,
  and never enter a tour. A web search on 2026-12-18 found no 2026 date for
  either, so neither can be re-confirmed from here; both are in the Atlas
  request. If Atlas cannot confirm them before the 2027 season opens, retire
  Spirit Square (its newest date is 2022) by deleting its entry in `seed.ts`.
- **Christmas pages read from production, 2026-12-18** (rendered text of
  `/christmas`, `/discover`, `/movies`, `/advent`, `/list`, `/dining`):
  - No past-dated event is shown as current. Runs that end this weekend
    (Downtown Vernon Christmas Saturdays, Dec 19; Santa Brunch, Dec 20) are
    still listed with their stated end dates, which is correct today; they
    drop out after.
  - Two expired sentences come from Atlas descriptions (SilverStar "before
    Nov 3rd", Centennial Rink "now closed for 2025-2026"): in the Atlas request.
  - Many ongoing events say "Times not listed": honest, the source gives none.
  - Photos: events carry a poster, venue photo or illustration credit; some
    have none. Not a defect, but not counted either.
  - `/christmas/dining` reads "0 within 30 km" and the location line says
    "Around Mount Pleasant, Vancouver" for the anonymous renderer: its default
    place was Vancouver, where Atlas holds no Christmas restaurants. Not
    reproduced for a Vernon visitor; not changed. Worth a look by Lorne on a phone in Vernon.
- **Playwright:** `e2e/christmas-lights-share-hours-m2082.spec.ts` covers the
  share/copy-link fallback, the Facebook sharer link, the hot chocolate search
  link, and the optional hours reaching the submit request. It needs no store
  (the submit is intercepted).
