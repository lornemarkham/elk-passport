# Something New — Operation Make 2027 Interesting (M2014)

**Status:** built, in Labs as _Experimental_. Routes `/new` and `/new/boards`.
**Brief:** the owner's _P0 — Operation Make 2027 Interesting_ (mission 2014).
**Doctrine:** §1 (_I never thought of that_), §2.1 (no questionnaire in front of
possibility), §2.4 (let people want too much), §2.6 (save is not the end), §9
(saved leads somewhere), §12 (an experience need not be a listing), §13
(Inspiration is fenced — this is not it).

## What it is

Discovery answers _what is on near me_. Something New answers the question
before it: _what could I even be into?_ Thirty-six ideas — amateur radio,
welding, sausage making, avalanche education, gardening, photography, outdoor
skills, hunting education, dancing, cooking classes, kids' adventures, things
for couples, clubs and community — each a photographic-weight tile with a
plain fact first and a hook, filterable by kind and by who is coming.

### An idea is not a listing

`src/domain/curiosity/catalogue.ts`. An idea is Passport's editorial judgement
that a kind of thing is worth a person's curiosity. It is labelled _an idea from
Passport, not a listing_, and a test refuses a price, a clock time or a year in
its words. It names no venue, instructor or availability. Where it states a rule
of the world (BC's hunter-education course comes before a first licence; a
drone's weight sets its certification) it is written to be true without a date,
and the page tells a person to check the provider.

### Real records, from Atlas, and honest gaps

`src/domain/curiosity/atlasMatch.ts` reads the corpus Discovery reads
(`discoveryPool`, one shared slice, no second catalogue) for the words an idea
names, in each record's own **name**, **type** (subtype) or **description**.
Every match carries the word it matched and where, and the card says it:
_Atlas's name says "ceramics"_.

**Atlas has no Course, Instructor or Club entity yet.** Atlas ADR 054 (an
experience is not its venue, its provider or its occurrence) is accepted and
unbuilt: a club is an Organization, a class an Activity or Experience, and none
says "course". So Passport does not claim a record is a course. It says what
Atlas's own words say, shows the strongest four, and where Atlas holds none it
says **"Atlas doesn't hold one we can point at yet. That is a gap, not a no."**
and offers the shared _+ Know one?_ suggestion (ADR 025's one queue). When Atlas
ships first-class courses, only `atlasMatch.ts` changes.

Measured on the committed 2026-10-11 corpus through the local Atlas stand-in:
30 of 36 ideas have at least one record; amateur radio, avalanche education,
hunter education, couples' classes, glassblowing and drones have none, which are
real gaps worth an Atlas request. The corpus is dated;
production is larger.

### Five boards

_Things I want to learn · experience · Places I want to explore · Things we can
do together · Things I never considered._ Kept on the person's own device
(`localStorage`, no account — §2.1). An item is an idea or an Atlas record; it
may sit on several boards; saving never needs a choice first. **Named, not
resolved:** whether these should also become Atlas boards for signed-in people
(they would join My Stuff's Ideas, ADR 010 and the 2026-11-08 overhaul). Until
that is decided there are two homes for a want; `/new/boards` says it is kept on
this phone. This does not answer §15.14 (Want / Plan / Lived): `planned` here is
a fact about a scheduled slot and nothing more.

### Saving, sharing, planning, scheduling

| Step         | How                                                                                                                                              |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Save         | _Add to a board_ on an idea; **+** on an Atlas record.                                                                                           |
| Share        | `/new/boards?b=…`: boards only (ids and names), **never the diary**. Read-only; _Copy to my boards_. A bad link is an empty board, not an error. |
| Plan         | _Make it a day_ opens Go Have a Day (`/go?say=…`), the one planner. Not duplicated.                                                              |
| Schedule     | _Pick a time_ gives an item a day, start and length. `.ics` export (RFC 5545, floating local time) imports into any calendar.                    |
| Real details | An Atlas record links to its shared place page (`/passport/<id>`), which carries Save, Add to My Day, Directions, Call.                          |

## Integration points: ELK Learn (ELL) and ELK Calendar

Defined in `src/domain/curiosity/ports.ts`, **proposed** in
[ADR 030](../../architecture/decisions/030-something-new-hands-intent-to-learn-and-calendar.md).
Nothing calls out; nothing is duplicated.

- **ELK Learn (ELL)** owns _capability_: its rules do not bend (output is not
  capability; personal learning records are private by default). Passport sends
  ELL an **intention, never a result** (`LearningIntent`: an idea id, the title,
  `source: "passport:something-new"`, the Atlas records looked at as exposure
  only, a timestamp). It keeps no level, no streak, no score, and displays
  nothing from ELL as progress. Skills worth building (`learning: true`) say
  _ELK Learn isn't connected yet; when it is, Passport will hand it a want,
  never a score._
- **ELK Calendar** owns _scheduling_. It is private, self-hosted (ELK Home) and
  exposes no public API. Today Passport writes standard `.ics`, which ELK
  Calendar, Google, Apple and Outlook import. `CalendarPort` is the shape for a
  future adapter; the default `notConnectedCalendar` returns nothing and the UI
  says so.

What an adapter needs before it is built (not done here): the owner approving a
network path into a private household service; an identity contract (whose
calendar); ELL stating which of its records Passport's intent may create. Each
is the other product's or the owner's call.

## Preserved

Go Have a Day is untouched: `/go`, Discovery, My Stuff, Christmas, Snow,
the bar and every route are unchanged. The only edits outside the new files are
the Labs catalogue entry (`src/lib/experiences.ts` + its test + a preview
image).

## Named, not resolved (owner)

1. **Where it is reached.** It is a Labs entry (_Experimental_), because the
   bar and the Experiences menu are fixed by the doctrine (§9, 2026-11-17).
   Promoting it to the bar, or to a homepage strip, is a product decision. The
   homepage strip is _seasonal, chosen_ (`ACTIVE_SEASON`), so an evergreen door
   does not belong in it without that call.
2. **Local vs Atlas boards** (above).
3. **Highly visual.** Idea tiles are drawn (colour and a kind's mark), not
   photographs: Passport has no openly licensed photographs for these kinds, and
   the doctrine forbids an unrelated stock photo as a stand-in for a find
   (2026-11-13). Atlas records carry their own picture where Atlas has one.
   Photographs for ideas need a sourcing decision (§12's _inspirational
   photographs_ allowance covers Christmas's ways only). Immersive video is
   Inspiration (§13), fenced.
4. **Near me.** Records are not yet ordered or filtered by the remembered place
   (ADR 020); the cards show Atlas's area label. §7 makes location a top
   priority; this is the next slice.
5. **Atlas gaps to request** (Atlas missions, not Passport): first-class
   Course/Instructor/Club (ADR 054); records for amateur radio clubs, avalanche
   courses, hunter education, glassblowing, drones and couples' classes.

## Tests

`src/domain/curiosity/curiosity.test.ts` (catalogue integrity, matcher, boards,
share, `.ics`, ports) and `e2e/something-new.spec.ts` (ideas, filters, phone
width, boards, a slot, calendar file, share link, bad link, Make it a day, and
a real Atlas record when a stand-in serves).
