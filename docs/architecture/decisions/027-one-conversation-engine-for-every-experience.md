# 027 — One conversation engine for every experience

**Status:** PROPOSED (2026-11-28, mission 1183). Built for the Say It Lab
(`/labs/talk`); no other experience uses it yet. Owner to accept or reject.

## Context

The owner's Lab brief (M1183) asks that typing, dictating, talking and
tapping be "different ways of interacting with the same discovery
experience", and that GoHaveADay, Christmas, Date Night, Snow Day, the Day
Builder and future experiences share **one** action interface — SEARCH,
FILTER, SAVE, REMOVE, COMPARE, EXPLORE, BUILD PLAN, MODIFY PLAN, GET
DIRECTIONS — rather than each building a conversational engine.

Passport already has the parts: Discovery's sentence reader and answer
(`lib/ai/ask`, ADR 005/006), the occasion reader (`domain/occasion`), the Day
Builder (`domain/day`), and the Pocket's boards for saving. What it lacked was
the layer that says which of those a turn is asking for, and remembers what
"the second one" was.

## Decision (proposed)

1. **Actions are the contract** (`lib/converse/actions.ts`). A tap and a
   sentence become the same validated action. Actions name Atlas subjects by
   id only.
2. **Words are read deterministically first** (`interpret.ts`); a model, where
   configured, may only choose among the same actions and the ids on screen
   (`model.ts`). Doctrine §3 and ADR 005 hold: AI reads; Atlas decides.
3. **The session lives with the person** (`session.ts`): a small JSON state in
   their tab, sent with each turn and validated field by field. No new store,
   no table, no migration. Saving for a signed-in person goes through the
   Pocket's existing boards (doctrine §9, 2026-11-08).
4. **The server answers statelessly** (`respond.ts`, `/api/labs/converse`)
   from Discovery's pool, reusing `answerAsk`, `fitOccasion` and `buildDay`
   unchanged.
5. **An experience adopts it by mounting its own page** over the same route
   and actions; it may narrow the pool (Christmas) or the plan shape (Date
   Night). Shared capability, not shared UI (§10).

## Consequences

- No second planner, answerer or save store. A fix in `buildDay` or
  `answerAsk` reaches the Lab at once — and a bug there shows up here
  (the "nothing outdoors" negation in `readAsk`, worked around in
  `interpret.forReader`, reported).
- The session is per tab: closing it forgets the conversation (saves made
  while signed in remain in My Stuff).
- Voice is the browser's own where it has one; server transcription is a
  fallback that spends only with a key (`/api/labs/converse/transcribe`).

## Open

- Whether experiences should adopt it, and in what order — owner.
- Whether the session should persist across devices (would need a store and
  this ADR revisited).
