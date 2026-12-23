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

## Addendum (M2271, 2026-12-23): one announcement gate, and the shared tier proposed

### Reconciled now (built and tested)

Sesh Wars has two event models: this reducer (`src/domain/competitions`, any
format) and the SilverStar Rail Jam event manager (`src/domain/railjam`,
M2269/M2270, judged rail jams with full event management). They are **not
merged**; a merge is a larger, separate step and neither model is wrong for
its job. Before either announces anything real, they now share:

1. **One announcement gate**, `src/domain/competitions/announce.ts`
   (`announceIssues`). Both `competitions/rules.ts` `publishIssues` and
   `railjam/manage.ts` `listingIssues` map their record onto the same facts:
   name, venue, organizer, date, divisions, registration window, waiver,
   **first-aid contact, feature inspection, insurance or sanction**, resort
   permission, judges, fee refund policy and how to pay, unconfirmed
   sponsors. Before M2271 the Rail Jam listing asked for none of the safety
   floor and no judge. Timing and team rules stay in the competitions model
   (Rail Jam has neither); waiver approval and "the demonstration is never
   listed" stay in Rail Jam. Rail Jam records the resort's permission at the
   moment of approval (`approveListing`), so it does not pass `permission`.
2. **One public-name rule for minors.** Rail Jam's public spectator page and
   season table now print a minor by first name only and drop hometown,
   matching `competitions/rules.ts` `publicName`; `publicEvent()` also strips
   the organizer-only fields (contact, birth date, guardian, waiver, payment)
   before a public component sees the event. A rider counts as a minor when
   their age on the day is under the guardian age or their division only
   takes riders under it (Groms).

Still different, named: competitions uses age bands (`adult`/`teen`/`child`)
and media consent; Rail Jam uses birth dates and a configurable guardian age.
Which one a real event uses is decided with the minors' data policy below.

### The shared tier: proposed, not built

Nothing below exists. It is the shape a server tier would take so the
platform works across devices (organizer laptop, judges' phones, riders,
spectators). Every numbered item marked **owner** is a decision for Lorne;
accounts and minors' data are PROTECTED.

1. **Server.** The reducers run on the server behind one route per model
   (`POST /api/sesh-wars/<model>/<eventId>` with an action), the same pattern
   as CourtQueue and Conference (`src/lib/courtqueue`, `src/lib/conference`):
   a memory store for tests and a Postgres store in production, every table
   with RLS and explicit GRANTs (prod has no default grants). Event documents
   stay one row each (`jsonb`), with the judges' score log as an
   append-only table so offline judges' outboxes (`railjam/sync.ts`) replay
   idempotently by entry id. Persistence changes; rules do not.
2. **Organizer accounts (owner, PROTECTED).** An organizer is a signed-in
   Passport user (`currentUser()`), and an event has an owner plus invited
   co-organizers. No new auth system. Until the owner approves this, the
   device tier stays the only tier.
3. **Signed links for judges, check-in desk and volunteers.** Not accounts:
   an HMAC-signed, expiring capability link per role and event
   (`<eventId>.<role>.<judgeId>.<expiry>.<sig>`, `node:crypto` HMAC as in
   `src/lib/conference/identity.ts`), revocable by rotating a per-event
   secret. A judge link can only submit scores for that judge; a desk link
   can only check in. The secret is a server env value (owner provisions it).
4. **Riders and spectators** need no account: registration returns a signed
   rider link (to sign the waiver, withdraw, see their heat); spectators read
   the public projection only (`publicEvent`), served from the server.
5. **Minors' data policy (owner, PROTECTED; a proposal to react to).**
   - Collect only what a rule needs: birth date (age on the day), guardian
     name, relationship, contact, typed consent with its time and the waiver
     version.
   - Never public: birth date, age, guardian, contact, hometown of a minor;
     minors appear by first name (built, above). No minor's photo or clip is
     public.
   - Retention: guardian contact and birth date deleted **30 days after the
     event** (refund and dispute window), keeping only age band and division;
     signed waivers and consent records kept as long as the resort's insurer
     requires (**owner to obtain the number**; it is commonly years, not
     days), then deleted; results keep first name, division and score.
   - Deletion on request by the guardian through the organizer, logged.
   - Reminders to a minor go to the guardian only (built on the device tier);
     any email/SMS provider waits for the CASL consent decision.
     These numbers are proposed values, not verified legal requirements.
6. **Payments stay out** (decision 3 above). A processor is a separate owner
   decision (PROTECTED: payments).

## Consequences

- An event can be run end to end on one device, honestly labelled; it cannot
  yet be shared with other riders' devices.
- Moving to the server tier changes persistence, not rules.
- Conflicts named, not resolved: doctrine §14 "elaborate social games";
  cross-crew public leaderboards (M2267); payments; organizer accounts.

## Reverse

M2271's gate: inline `announceIssues` back into `publishIssues` and restore
the pre-M2271 `listingIssues` (git history), and remove `publicEvent` from
`Spectator.tsx` and the `display` argument from `seasonTable`.

Delete `src/domain/competitions`, `src/components/competitions`,
`src/app/snow/sesh-wars/competitions` and the three door edits
(`MountainHome.tsx`, `CrewSesh.tsx`, `sesh-wars/layout.tsx`). No data or
schema exists to undo.
