# Christmas — final customer experience polish (M1439)

**Owner brief:** "P1 — Christmas final customer experience polish", after the
December 7 production review. Preserve the current visual direction. Improve
personalised planning visibility, lights map usefulness, event card
consistency, geographic relevance, missing-image presentation, date and
location filters, adventure saving and planning, mobile usability, and sharing
with a QR visitor experience. Coordinate with Atlas and Passport. Test family,
couple and low-budget adventures start to finish, then verify production.

This pass delivers **two** changes and verifies the existing journeys. Most of
the brief is listed below as not done, so nobody reads this as complete.

## What changed

| Area                  | Change                                                                                                                                                                                                                                                                                                 | Code                                                                                                               |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| QR visitor experience | An approved display's page has **Make a poster code**. It draws a QR of that display's own page (`/christmas/lights/<id>`) on whichever host serves it, with the address and **Download for printing** (PNG). Closed by default; nothing is drawn on every page. Pending or private displays get none. | `src/components/christmas/lights/PosterQr.tsx`, `src/app/christmas/lights/[id]/page.tsx`                           |
| Mobile usability      | On a 390×844 phone the **Build My Lights Tour** button sat 2 px below the fold, because the map was 63svh of a tall header stack. The map is now 62svh (still at least 506 px tall). The existing lights e2e asserts this.                                                                             | `src/components/christmas/lights/Explorer.tsx` (`h-[62svh]`, phones only; the desktop `sm:h-[78svh]` is unchanged) |

No dependency changed: `qrcode` was already in `package.json`, so
`package.json` and the lockfile are untouched.

## Verified

- `npx tsc --noEmit`: exit 0 (on the merged tree, after the last change).
- `npx eslint .`: 0 errors; the 56 warnings are pre-existing.
- `npx prettier --check` on the changed files: clean.
- Full `npx vitest run` (before the `main` merge and the height change):
  465 files passed, 5,490 tests passed, 78 skipped, exit 0. The height change
  is CSS only and no unit test covers it.
- `PosterQr.test.tsx`: 3 passed (points at the display's route; closed until
  asked, then draws the code for this page; closes and removes it).
- E2E on a build served on port 3131 (`christmas-lights.spec.ts` and
  `christmas-journeys.spec.ts`): 7 passed, 4 skipped (the identity-gated
  lights tests, which need `E2E_LIGHTS_IDENTITY=1` and the memory store), and
  1 failed in the parallel run. The failure was the desktop map's wait for
  `data-ready`, a timeout during map initialisation. The same test passed when
  run alone (1 passed, 9.0 s). It is load-sensitive, not caused by these
  changes, and I have not fixed it.
- The new poster-code e2e passed on the 390 px viewport.
- **Baseline:** the untouched HEAD (`5586a1c`) reproduces the phone CTA failure
  exactly (`845.97 ≤ 844`). So it predates this pass, and the height change is
  what fixes it. The test passes after the change.

What this does **not** prove: that a printed code scans from a real phone camera
on a real window. Only the page and the drawn image were checked, not a scan.

## Not done in this pass (the brief's remaining items)

| Brief item                       | State                                                                                                                                                                                                                                                                             |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Personalised planning visibility | Not changed. Needs a look at My Christmas and the planner together before any change.                                                                                                                                                                                             |
| Lights map usefulness            | Only the poster code and the phone fit. Map and tour behaviour is otherwise unchanged since M1179.                                                                                                                                                                                |
| Event card consistency           | Not re-audited. The standard card and `consistency-m1179.test.ts` are the existing guard.                                                                                                                                                                                         |
| Geographic relevance             | Not changed. The WHERE / WHEN / HOW FAR rules are in `DISCOVERY-UX-REPAIR.md`.                                                                                                                                                                                                    |
| Missing-image presentation       | Not changed. A find with no real picture is already a text card (M942).                                                                                                                                                                                                           |
| Date and location filters        | Not changed. Behaviour is set by M1154, M1175 and M1179.                                                                                                                                                                                                                          |
| Adventure saving and planning    | Not changed.                                                                                                                                                                                                                                                                      |
| Mobile usability (wider)         | Only the lights map fit above. No phone review of other Christmas pages was run.                                                                                                                                                                                                  |
| Family and low-budget journeys   | **Gap.** `christmas-journeys.spec.ts` names a first visit (A), a market day (B), several interests (C), a couple's evening (D), navigation (E) and a phone from a QR card (F). None is named for a family with children or a low-budget day. These were not written in this pass. |

## Atlas and Passport coordination

- **Atlas content gaps:** already recorded in `FINAL-POLISH-M1179.md`
  (restaurant and café hours, event times, daily hours for multi-day runs,
  lights pins near the map). No new Atlas request was written in this pass.
- **Shared contracts:** none changed. No `src/lib/schemas.ts`, no migration,
  no `src/app/layout.tsx`, no shell, no `package.json`.
- **Passport `main`:** merged into `feature/christmas` (`d00a863`). `main`
  touched no Christmas paths, so the merge was clean.
- **Outside my lane:** none.

## Status

- Built and tested on `feature/christmas`; committed as `8d74663` (the poster
  code) and the height fix after it.
- Production: not yet verified. The next step is to offer `ship/christmas-m1439`
  for the release runner. Production is verified only when the live
  `/christmas/lights/<approved id>` page shows **Make a poster code** and the
  phone layout fits the Build button without scrolling.

## Follow-up M1444 (2026-12-08)

- **Phone fit, production, real Chromium** (Playwright, `https://gohaveaday.com/christmas/lights`): "Build My Lights Tour" bottom edge is 767.5 px on 390×844 and 703 px on 360×740, so it is on screen with no scroll. Desktop 1280×800 is below the fold (946 px); not a phone item.
- **Consistency:** `src/domain/christmas` vitest, 40 files, 444 passed (includes `consistency-m1179.test.ts`).
- **Desktop map e2e:** three parallel runs of lights + journeys + final-polish specs against a fresh `next start` on 3131: one run had the desktop map `data-ready` wait fail (first run, cold server), the next two passed 10/10. `data-ready` is set on MapLibre's `load`, which waits for the style fetched over the network, so a slow style fetch is the likely cause. Not changed.
