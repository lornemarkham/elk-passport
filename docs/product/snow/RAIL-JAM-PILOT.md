# Rail Jam pilot (M2269)

**Brief:** a polished, demonstrable, end-to-end rail competition experience
that Lorne can show a resort event coordinator in person: organizer, judges,
riders, spectators and the business model, with a realistic SilverStar demo
using clearly labelled fictional participants. Preserve existing Sesh Wars.
**Do not imply SilverStar endorsement or announce a real event.**

## Where it lives

Front door: **`/rail-jam`** (short address `/railjam`). It sits beside, not
inside, `/snow/sesh-wars` so the demo is white-labelled and free of the Sesh
Wars banner; the competitions hub links to it. Nothing in Park Wars, the crew
tab or the M2268 competitions platform was changed beyond that one link.

| Route                              | What                                                                                   |
| ---------------------------------- | -------------------------------------------------------------------------------------- |
| `/rail-jam`                        | Pilot front door: roles, events, template picker, season                               |
| `/rail-jam/silverstar-demo`        | **Spectator**: now riding, standings, schedule, riders, highlights, sponsors, QR       |
| `/rail-jam/<id>/organize`          | **Organizer**: checklist, details, check-in, judges + criteria, heats + order, results |
| `/rail-jam/<id>/judge`, `/<judge>` | **Judges**: mobile scoring sheet, offline outbox, corrections with history             |
| `/rail-jam/<id>/register`          | **Rider**: one-minute registration                                                     |
| `/rail-jam/<id>/rider/<rider>`     | **Rider profile**: schedule, results, achievements, clips, share card, QR              |
| `/rail-jam/season/<series>`        | **Seasonal championship**, per division, best three results                            |

## Requirement map

- _Create a competition, repeatable templates, multi-resort_: `createFromTemplate`
  with three shipped templates (classic heats + final, open jam session, youth
  progression) and "save as my template"; resort picker themes the whole event
  (SilverStar, Big White, Winter Park; colours only, no logos).
- _Divisions, format, criteria_: divisions from the template; criteria are
  editable (name, hint, weight) until scoring starts; runs, best-run or
  best-two, heat size, final size.
- _Registrations and check-in_: `registerRider`, desk add, check-in/undo,
  withdraw, roster CSV (contacts organizer-only).
- _Judges_: panel, per-heat panel assignment, personal judge links with QR.
- _Heats and rider order_: even heats from who checked in (bib order or a
  repeatable draw), move rider/heat, move between heats, posted schedule,
  start / next rider / back, finals from qualifying (lowest rides first).
- _Publish results_: provisional until the organizer publishes with their name;
  refused while heats are unfinished unless forced; can be withdrawn.
- _Judge mobile scoring, criteria_: `Judge.tsx` (big tap targets, weighted
  total, sticky submit).
- _Corrections and audit_: scores are **append-only**; a correction names the
  entry it replaces and a reason; history visible to the judge and organizer.
- _Offline with reliable sync_: `domain/railjam/sync.ts` + `store.ts`. Outbox
  first, idempotent by `opId`, latest-wins per judge/rider/run (order of arrival
  irrelevant), refused entries leave the queue with a reason, transport failure
  keeps the queue, backoff 1.5 s to 30 s, retry on `online`.
- _Riders_: schedule, profile, results and ranking, highlights, achievements and
  a share card (PNG via Web Share where the phone allows, else download).
- _Spectators_: live standings (provisional/official labelled), who is riding
  and on deck, schedule, riders, highlights, sponsors, QR; no app, no account.
- _Business_: resort-branded, sponsor placements (title / presenting /
  community; unconfirmed = labelled placeholder), seasonal championship,
  templates, multi-resort.

## The demonstration

`domain/railjam/seed.ts` builds it by **running the real operations**
(register, check in, build heats, start, score, advance, finals, publish), so
it can't show a state the product couldn't reach. 27 fictional riders (every
bio starts "Fictional."), four "Demo Judge" names, three placeholder
sponsors, a placeholder date, and a previous fictional event in the same
series so the season table has something to add. A banner on every page says:
_Demonstration · fictional riders, judges and sponsors · not an announced event ·
not endorsed by SilverStar_. Every page is `noindex`.

Demo controls (organizer page): reset to **before / mid-event / finished**, and
"other judges score the current rider" (stands in for other phones).

### Suggested 10-minute walk-through

1. `/rail-jam`: the honesty card, then **Run it as the organizer** > Reset: before the event.
2. Riders & check-in: check in everyone; Heats: build, show the order moves, set
   panel; Overview: go live; start a heat.
3. Phone (scan the judge QR from Judges): score a rider; flip airplane mode
   (or the demo switch), score again, show "saved on this phone", reconnect.
4. Correct a score with a reason, show the history, then the organizer's audit.
5. Spectator QR: standings move; show schedule, highlights, sponsors.
6. Reset: finished: results official, rider profile, achievements, share card, season table.

## Honest limits (read before promising anything)

1. **State is on the device.** Events, scores and the judge outbox live in the
   browser (`localStorage`); several tabs on one device stay in step, but a
   spectator's _other_ phone does not see the organizer's laptop. The sync code
   is real and exercised (the "server" is the device's own event log behind a
   `Transport`), so the shared tier is a transport + tables + accounts, not a
   rewrite. For an in-person demo run judge, organizer and spectator in one
   browser (tabs), or on one phone. **Needs the owner:** a shared event
   server (ADR 031 is the proposal), organizer accounts (PROTECTED: auth),
   and judge links that are signed rather than guessable.
2. **No video hosting.** Highlights are placeholder frames or a link; a rider
   can play a clip from their own phone. Hosting needs storage and a
   moderation decision (ADR 019).
3. **No sign-in for judges** in the demo; no payments (M2268 stands: the
   organizer collects).
4. **Its own event model, one announcement gate (M2271).** The pilot is not
   merged into the M2268 competitions reducer, but both now list an event
   only through `competitions/announce.ts` (permission, safety floor, waiver,
   judges, fees, sponsors), and public pages print minors by first name
   under the same rule. Remaining differences (age bands vs birth dates) are
   named in ADR 031's addendum.
5. **Real events:** SilverStar's agreement, sponsors, waiver and insurance
   wording, and the date are the resort's and the owner's. Nothing here
   announces or claims any of it.
