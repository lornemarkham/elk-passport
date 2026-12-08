# Christmas — final customer experience polish (M1439)

**Owner brief:** "P1 — Christmas final customer experience polish", after the
December 7 production review. Preserve the current visual direction. Improve
personalised planning visibility, lights map usefulness, event card
consistency, geographic relevance, missing-image presentation, date and
location filters, adventure saving and planning, mobile usability, and sharing
with a QR visitor experience. Coordinate with Atlas and Passport. Test family,
couple and low-budget adventures start to finish, then verify production.

This pass delivers **one** change and verifies the existing journeys. The rest
of the brief is listed below as not done, so nobody reads this as complete.

## What changed

| Area                  | Change                                                                                                                                                                                                                                                                                                 | Code                                                                                     |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| QR visitor experience | An approved display's page has **Make a poster code**. It draws a QR of that display's own page (`/christmas/lights/<id>`) on whichever host serves it, with the address and **Download for printing** (PNG). Closed by default; nothing is drawn on every page. Pending or private displays get none. | `src/components/christmas/lights/PosterQr.tsx`, `src/app/christmas/lights/[id]/page.tsx` |

No dependency changed: `qrcode` was already in `package.json`, so
`package.json` and the lockfile are untouched.

## Verified

- `npx tsc --noEmit`: exit 0.
- `npx eslint .`: 0 errors (warnings are pre-existing).
- `npx prettier --check` on the changed files: clean.
- `src/components/christmas/lights/PosterQr.test.tsx`: 3 passed (points at the
  display's route; closed until asked, then draws the code for this page;
  closes and removes it).
- `e2e/christmas-lights.spec.ts` "an approved display offers a poster code that
  opens its own page": passed on a 390 px viewport, against a build on port 3131.
- Persona journeys (`e2e/christmas-journeys.spec.ts`, A–F): see the run noted
  under Status below.

What this does **not** prove: that a printed code scans from a real phone camera
on a real window. Only the page and the drawn image were checked, not a scan.

## Not done in this pass (the brief's remaining items)

| Brief item                       | State                                                                                                                                                                                                                                        |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Personalised planning visibility | Not changed. Needs a look at My Christmas and the planner together before any change.                                                                                                                                                        |
| Lights map usefulness            | Only the poster code. Map and tour behaviour is unchanged since M1179.                                                                                                                                                                       |
| Event card consistency           | Not re-audited. The standard card and `consistency-m1179.test.ts` are the existing guard.                                                                                                                                                    |
| Geographic relevance             | Not changed. The WHERE / WHEN / HOW FAR rules are in `DISCOVERY-UX-REPAIR.md`.                                                                                                                                                               |
| Missing-image presentation       | Not changed. A find with no real picture is already a text card (M942).                                                                                                                                                                      |
| Date and location filters        | Not changed. Behaviour is set by M1154, M1175 and M1179.                                                                                                                                                                                     |
| Adventure saving and planning    | Not changed.                                                                                                                                                                                                                                 |
| Mobile usability                 | Only the new section, which uses the same 48 px touch targets as the pin page. No phone review was run.                                                                                                                                      |
| Family and low-budget journeys   | **Gap.** `christmas-journeys.spec.ts` names a first visit (A), a market day (B), several interests (C), a couple's evening (D), navigation (E) and a phone from a QR card (F). None is named for a family with children or a low-budget day. |

## Atlas and Passport coordination

- **Atlas content gaps:** already recorded in `FINAL-POLISH-M1179.md`
  (restaurant and café hours, event times, daily hours for multi-day runs,
  lights pins near the map). No new Atlas request was written in this pass.
- **Shared contracts:** none changed. No `src/lib/schemas.ts`, no migration,
  no `src/app/layout.tsx`, no shell, no `package.json`.
- **Outside my lane:** none.

## Status

- Persona journeys and lights e2e: see the final line of this section.
- Full vitest run: see the final line of this section.
- Ship: `feature/christmas` carries the change; offering it as
  `ship/christmas-m1439` for the release runner. Production is verified only
  after the runner ships it and the live page shows **Make a poster code** on an
  approved display.
