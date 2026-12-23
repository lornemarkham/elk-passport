# ADR 031: Local competitions: one reducer, announced only on approval, no money through Passport

**Status:** proposed (M2268, 2026-12-23)

## Context

Sesh Wars gained a whole-mountain crew competition (M2266) and seven Wars
(M2267). The M2268 brief asks for a platform for real-world, organizer-run
competitions with registration, judging, timing, leaderboards, sponsors,
standings and awards, free and paid, with two hard lines: nothing real is
announced and no payment is accepted without organizer approval.

## Decision

1. **One reducer owns every rule** (`src/domain/competitions/engine.ts`).
   Screens dispatch actions; the reducer refuses with a sentence. Tables,
   standings, awards and highlights are derived on read, never stored.
2. **Announcement is a state, gated by data.** `approved` needs an empty
   `publishIssues` (resort permission with giver and reference, safety,
   waiver, timekeeper and sanctioned course for timed events, confirmed
   sponsors, …) and a named authoriser. A demo or proposal carries `demo`/
   `proposed` and is always labelled.
3. **Passport takes no payment.** A fee needs a separate organizer approval;
   riders pay the organizer; the organizer records it. A payment processor is
   an owner decision (spend, legal, personal data).
4. **Official timing is imported, never measured.** A timed event requires a
   named timekeeper on a designated, resort-run course; times are CSV-imported
   or entered. This reconciles, and does not overturn, M2266's "no speed
   timing" (that rule is about public runs and crew play).
5. **Storage is a seam, with a device tier today.** The state lives in the
   organizer's `localStorage`. A server tier (the reducer behind an API;
   Postgres with RLS; Storage for media; accounts for organizers) is
   proposed, not built, and nothing was migrated.

## Consequences

- An event can be run end to end on one device, honestly labelled; it cannot
  yet be shared with other riders' devices.
- Moving to the server tier changes persistence, not rules.
- Conflicts named, not resolved: doctrine §14 "elaborate social games";
  cross-crew public leaderboards (M2267); payments; organizer accounts.

## Reverse

Delete `src/domain/competitions`, `src/components/competitions`,
`src/app/snow/sesh-wars/competitions` and the three door edits
(`MountainHome.tsx`, `CrewSesh.tsx`, `sesh-wars/layout.tsx`). No data or
schema exists to undo.
