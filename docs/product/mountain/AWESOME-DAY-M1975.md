# SilverStar: make it an awesome day (M1975)

_Owner brief "P0 — SILVERSTAR: MAKE IT AN AWESOME DAY", 2026-12-16. Builds on
`FIRST-CHAIR-M1965.md` and `SATURDAY-M1970.md`; nothing is rebuilt, the shared
mountain template is reshaped._

## What changed (shared template; Big White inherits it)

| Problem                       | Now                                                                                                                                                                               |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Generic, directory-like hero  | The name is the headline over the alpenglow photograph, a painted-village stripe (Main Street's three colours), a strapline, identity chips, credit.                              |
| One very long page            | **One panel at a time.** A sticky category bar (My day · Conditions · Lifts & runs · Coffee · Lunch · Après & music · Events · Lessons & fun · Stay · Nearby · Map · Crew).       |
| Date buried                   | Date and a sentence box sit in a card over the hero; the date is also pinned in the bar; the date and the category are both in the address (`?date=&view=`).                      |
| Conversational discovery low  | `AskBar` at the top: a sentence is read **by rules** (`views.ts routeAsk`) to the panel that answers it, else Discovery held to the mountain. Starter sentences are one tap.      |
| Cards only partly interactive | Whole card is the link (image, title); hours for the chosen day on food cards; + My day / Save / Who's in? unchanged.                                                             |
| Build a day, share it         | "My day" is a numbered walk (night, coffee, mountain, lunch, friends, tree, dated things). A bottom **day dock** appears with the first stop, names it, opens it, shares it.      |
| Stay or drive                 | `StayDecision`: night before vs morning side by side, from stated facts; a drive-time box gives "Leave by" from the resort's published first-chair hour (30 min allowance, said). |
| Christmas tree                | `TreeOuting`: the Province's rule, read from its page 2026-12-16 (free permit per Natural Resource District; not parks, private land, plantations, beside water). No spot named.  |

## Data integrity

Unchanged and re-checked: no reading is "Not reported", never zero or closed; a
venue with no hours says "No hours in Atlas" and is ranked between open and
shut, never dropped; an old reading says "Old reading"; the resort's published
hours carry "may change". Individual lift and run names still wait for Atlas
(mission 1972, `ATLAS-REQUEST-M1970.md`); the reader lists them the moment they
arrive.

## Decisions

- **Panels are CSS-switched, not routed** (HYPOTHESIS: instant switching beats
  a server round trip). Reverse: render only the `view` panel on the server.
- **`routeAsk` is deterministic** (doctrine §3, "AI reads; Atlas decides").
- Accommodation stays an asked-for panel (§12 unchanged, as M1970).
- Verified in a browser on phone (390) and desktop (1440): the Lorne-and-Jess
  journey (stay vs drive, leave time, coffee, lifts, Long John's, add to day,
  dock, tree, reload keeps the view). Specs updated to the panel layout.

## Follow-up, mission 1976 (2026-12-16)

Read on production after `b1ca458` shipped (runner, 09:07Z), Saturday Dec 19.

- **Hours render.** Atlas's `schedule.statements` reach the cards: Bugaboos
  7:30am–4:30pm, Paradise Camp 10:00am–2:30pm, Pizza Gratta 11:00am–7:00pm,
  Long Johns Pub 11:00am–11:00pm, Tube Town 12:00pm–8:00pm. Out of Bounds
  Bistro says "No hours in Atlas". Two cards still quote Atlas's older words
  (Black Pine Social 4–9pm, Bulldog Grand Cafe "Closed"); Atlas mission 1972
  rewrote both and its feed had not refreshed. Passport quotes; it does not
  correct.
- **Lift and run names do not render yet.** Atlas built `items[]`
  (`ship/atlas-m1972` 5588500) and its release waits for the owner's SHIP. The
  Lifts panel shows area counts and says the names are not in Atlas.
- **Coffee is ordered by the earliest stated opening** (`plan.ts`
  `earliestFirst`). Before, "An early coffee" offered a café opening at noon
  ahead of one opening at ten. A reorder only; nothing is dropped.
- **Coffee, Lunch and Après open on a photograph of the mountain**
  (`destinations.ts` `panelPhotos`, `Panel` `photo`): Main Street, the village,
  the chalet — the registry's openly licensed pictures, credited and dated on
  the picture. On live data most village venues have no picture of their own,
  so those panels were a column of plain cards. Stay, Lifts and Conditions have
  none: the decision and the readings lead. HYPOTHESIS; reverse by deleting
  `panelPhotos` from the destination.
- **One spec was stale after M1975**: `off-the-beaten-path.spec.ts` "one equal
  card, not a banner" looked on the default panel; the row lives in Nearby.
  The two failures M1975 named were server shape, not code:
  `christmas.spec.ts:23` fails identically on `fb11576` when the server has
  Atlas and the run lacks `E2E_ATLAS=1`; the Discovery row passes on both.
