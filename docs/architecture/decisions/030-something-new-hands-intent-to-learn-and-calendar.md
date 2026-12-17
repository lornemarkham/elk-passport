# ADR 030 — Something New hands an intention to ELK Learn and a slot to ELK Calendar; it duplicates neither

**Status:** PROPOSED (2026-12-17, mission 2014). Builds on ADR 010 (saved leads to
adventures), ADR 025 (one suggestion queue) and Atlas ADR 054 (an experience is
not its venue, provider or occurrence).

## Context

Operation Make 2027 Interesting adds `/new`: ideas for things a person never
considered, real Atlas records beside them, five personal boards, and planning
and scheduling. The brief asks for integration points with ELL (ELK Learn) and
ELK Calendar "without duplicating them".

- ELL (the Capability Lab) answers one question honestly: is the person getting
  better? Its rules: output is not capability, personal learning records are
  private by default, an agent's output is never the learner's capability.
- ELK Calendar is the calendar and tasks module of ELK Home: private,
  self-hosted, Google sync off, no public API.
- Atlas has no Course, Instructor or Club entity (ADR 054 unbuilt).

## Decision

1. **Passport sends ELL an intention, never a result.** `LearningIntent` carries
   an idea id, a title, a fixed `source`, the Atlas records looked at (exposure,
   not evidence of skill) and a timestamp. Passport stores no level, streak or
   score and shows nothing from ELL as progress.
2. **Passport writes standard iCalendar for scheduling** and defines
   `CalendarPort` for a later adapter. It builds no calendar, reminders or
   recurrence.
3. **Both ports ship as interfaces with a visible "not connected" default.** The
   UI says so and offers the file. A handoff the other product has not agreed to
   is never faked.
4. **Real records come from Atlas's own words, with the word shown.** Passport
   does not label a record a course, instructor or club; where Atlas holds none,
   the card says so and offers the shared suggestion queue.

## Consequences

- No network call, secret or migration was added.
- When ELL or ELK Calendar publish a contract, one adapter implements the port;
  `ports.ts` types are the proposed request shapes and are not a contract the
  other products have accepted.
- Boards are on the device. Whether signed-in people's boards become Atlas
  boards is open (README, _Named, not resolved_).

## Not decided here

Who may call ELK Calendar (identity), whether ELL accepts Passport intents at
all, and §15.14's Want / Plan / Lived vocabulary.
