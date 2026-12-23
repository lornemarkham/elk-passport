# Sesh Wars: Local Competitions (M2268)

**Brief:** extend Sesh Wars into a platform for organizing real-world mountain
competitions. Preserve private crew challenges and the terrain-park
competition. Organizer functionality for resorts, ski shops, clubs and
independent organizers: creation and registration, divisions, ski and
snowboard, individual and team, judging and community voting, official race
timing, photo/video, live leaderboards, sponsors and prizes, seasonal
standings, event calendars, awards and shared highlights. Free and paid
registration. Integrate with Snow Day and mountain pages. Start with a
proposed SilverStar competition. Design for Big White, Winter Park and every
future mountain. Respect resort permissions, safety, privacy and organizer
responsibilities. **Do not announce real events or accept payments without
organizer approval.** Build working organizer and participant flows.

## Where it lives

`/snow/sesh-wars/competitions`, under Sesh Wars (so the Experiences bar lights
Sesh Wars), reached from: the Sesh Wars banner, a door on every mountain page
(`Local competitions at <mountain>`, filtered to it), and a card on a Snow
Day's Sesh Wars tab. Nothing existing moved: Park Wars (`/snow/sesh-wars`) and
the crew tab are untouched; the crew tab and the park page are what they were.

| Route                                            | What                                                                          |
| ------------------------------------------------ | ----------------------------------------------------------------------------- |
| `/snow/sesh-wars/competitions`                   | Calendar, filters (mountain, sport, division, free/paid), results             |
| `/snow/sesh-wars/competitions/[id]`              | Event: overview, register, live leaderboard, gallery & vote, awards           |
| `/snow/sesh-wars/competitions/organize`          | Organizer front door: responsibilities, new draft, start from a shape         |
| `/snow/sesh-wars/competitions/organize/[id]`     | Run it: approve/open/live, details, riders, judging or timing, media, results |
| `/snow/sesh-wars/competitions/season/[mountain]` | Seasonal standings                                                            |

## The two hard lines, as code

`src/domain/competitions/rules.ts` and `engine.ts`. Every action goes through
one reducer (`apply`), so no screen can skip a rule.

1. **Nothing real is announced without the organizer's approval.** Status runs
   `draft → proposed → approved → open → live → complete` (or `cancelled`).
   Only `approved` and later are announced. `approve` needs the name of the
   person authorised to announce it **and** an empty `publishIssues` list:
   a name, a feature/course, an organizer, a future date, sports and
   divisions, a waiver the organizer wrote, a named first-aid contact, an
   inspected course, insurance or sanction confirmed, **the resort's
   permission with who gave it and a reference**, a named timekeeper and a
   sanctioned course (timed), named judges (judged), team sizes (team), a
   refund policy and a way to pay (paid), and no sponsor named who hasn't
   confirmed. After approval, date, fee, method and format are locked.
2. **Nothing is paid for without approval, and Passport collects no money.**
   A fee needs a separate `approvePaid` before registration may open. There is
   no payment processor: a paid rider is registered as _payment due_, told how
   to pay the organizer, and the organizer marks them paid, waived or
   refunded. A rider can't check in until paid. This is deliberate: taking
   payments is a PROTECTED area (spend, legal, personal data) and needs the
   owner's decision, see _Needs the owner_.

The SilverStar demonstration is `proposed` and `demo`, with the resort's
permission deliberately _not asked_ and no confirmed sponsor. Its own page
lists what an organizer would still need. It names no real sponsor and does
not claim SilverStar has agreed to anything.

## What's built

- **Competition creation and registration.** Organizer form with every field
  above; rider registration with waiver, division, sport, team name, optional
  contact (organizer-only), media consent, capacity, waitlist (promoted on
  withdrawal), bibs.
- **Divisions and categories.** Beginner / intermediate / expert; ski /
  snowboard. Boards are one per sport × division, so a beginner is never
  ranked against an expert.
- **Individual and team.** A team has a size range and a number of results that
  count; its value is the sum of its best N; a team under the minimum is
  listed but unranked; a team's division is its highest member's.
- **Judging and community voting.** `judged` (panel; best run; five or more
  judges drop high and low), `community` (distinct voters per rider, one vote
  per entry, 5 votes a person, no self-vote, approved entries only),
  `blended` (weighted), `timed`.
- **Official race timing.** `parseTimingCsv` reads a timing system's export
  (`bib, run, time[, status]`, header optional, comma/semicolon/tab, `m:ss.hh`
  or `ss.hh`, DNF/DNS/DSQ); bibs are matched to riders; bad bibs, bad times,
  out-of-range runs and duplicates are reported and skipped, never guessed.
  Times may also be entered one at a time. A time is 3 s to 30 min. **There is
  no stopwatch anywhere.** See _Speed rule_.
- **Photo and video.** Riders who consented submit a photo, or a clip's still
  frame (the clip stays on the phone, ADR 019 unchanged). Every submission
  waits for the organizer. Captions are held to Sesh Wars' safety line.
- **Live leaderboards.** Derived on read; "live and provisional" until the
  organizer confirms, then "official".
- **Sponsors and prizes.** A sponsor is named only once confirmed; prizes are
  place 1–3, crowd favourite, or everyone; values are the organizer's words.
- **Seasonal standings.** Official, completed events only; best four count;
  100/80/60/50/45… points; per sport × division, and team tables.
- **Calendar.** Announced events plus labelled proposals; drafts never; `.ics`
  export (a proposal exports `TENTATIVE`, "(PROPOSED)").
- **Awards and shared highlights.** Podiums, community choice and
  participation; the most-voted pictures from riders who agreed; a share text
  with results only.
- **Integration.** Mountain pages (SilverStar, Big White, Winter Park, one
  shared template) carry the door and name any proposal for that mountain;
  the Snow Day Sesh tab links to the calendar. Every mountain id in
  `domain/snow/mountains.ts` is selectable; nothing is SilverStar-specific.

## Privacy, safety and minors

- Contact details are on the registration only and appear only in the
  organizer's console and their own CSV; never on a board, a highlight or a
  share.
- Under-18s only if the organizer allows them, each with a named guardian's
  consent. A 13–17 shows a first name only. **Under 13: no pictures, ever**
  (consent is forced off).
- A rider's photos are shown only with their media consent.
- Helmets are not a switch (`helmetRequired: true`). Captions that escalate
  risk, glorify injury or leak contact details are refused.
- The resort's permission, insurance and first-aid contact are the
  organizer's to supply and responsibility to keep true; the product records
  them and refuses to announce without them. It does not verify them.

## Speed rule (reconciled, not overturned)

M2266/2267: the product never times or ranks speed. This brief asks for
"official race timing integration". The rule stands as follows: a timed event
exists only with a named timekeeper, a named course ticked as a designated,
resort-run, sanctioned race course, and the resort's permission on record;
times enter only as the timekeeper's official numbers; Passport has no clock.
Race Wars in a crew's tab is unchanged.

## Persistence: today, and the shared tier

**Today the platform's store is the organizer's own device** (`localStorage`,
`src/components/competitions/store.ts`) behind the reducer. An organizer can
build, approve and run an event, and a rider can register, submit and vote, all
on one device. **Sharing an event across devices is not built**: riders on other
phones cannot yet see an organizer's event. No tables were created or
migrated; nothing was applied to any database.

The proposed shared tier (ADR 031, proposed) keeps the same reducer on a
server: `competitions` (one row per event, JSON document + status),
`competition_registrations`, `competition_entries`, `competition_scores`,
`competition_votes`, `competition_results`; row-level security so a rider reads
public fields and their own registration, an organizer reads and writes their
own events, and contact details are readable only by the organizer; media in
Supabase Storage (ADR 019). Organizer identity needs accounts (auth is
PROTECTED). A migration was **not** written or run: there is no local Postgres
to verify one against, and an unverified migration is worse than a precise
description.

## Needs the owner (not decided here)

1. **Payments.** Taking money through Passport (a processor, fees, refunds,
   tax, who is merchant of record) is the owner's call. Today: organizer
   collects, Passport records.
2. **Shared events and accounts.** Server tier and organizer accounts (ADR 031).
3. **Public cross-crew leaderboards** (M2267 left them to the owner): event
   leaderboards here are organizer-run with registrant consent, minors
   first-name-only, and live on a public event page only once that event is
   announced. A _mountain-wide, always-on_ public leaderboard is still not built.
4. **Doctrine §14, "elaborate social games"**: this is the biggest Sesh Wars
   yet. It is a real-world, organizer-run event platform rather than a game,
   but whether it sits inside §6 or §14 is the owner's call, recorded not resolved.
5. **Any real event.** SilverStar (or any resort) agreeing to host; names of
   sponsors; waiver and insurance wording.
6. **Live timing vendor integration** (a direct feed from Alge, MYLAPS,
   Webscorer): file import is built; a live API needs a vendor and an agreement.

## Verification

Unit: `src/domain/competitions/competitions.test.ts`. End to end:
`e2e/competitions.spec.ts` (calendar, proposal labelling, sandbox, timing
import, voting, the full organizer→participant journey, phone overflow,
mountain door).
