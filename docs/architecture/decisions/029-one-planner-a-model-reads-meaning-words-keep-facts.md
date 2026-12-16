# 029 — One planner: a model reads meaning, the words keep the facts

**Status:** PROPOSED (2026-12-16, mission 1983). Builds on ADR 005 (AI reads;
Atlas decides), ADR 027 (one conversation engine) and ADR 028 (a conversation
decides; Atlas answers). Owner to accept or reject. Product detail:
[`docs/product/plan/PLAN-FROM-WORDS-M1983.md`](../../product/plan/PLAN-FROM-WORDS-M1983.md).

## Context

A family's sentence on SilverStar — four people, kids 6 and 10, nobody skis,
$200 on Saturday including lunch — opened the restaurant category, because
the mountain ask box (`routeAsk`, M1975) is keyword rules. The owner asked for
real intelligence, reusing Passport's existing OpenAI integration, grounded in
Atlas, as a capability every experience can use.

Measured before building: Passport already had three readers of a sentence —
`readBrief` (Day Builder), `readAsk` (Discovery) and `readProfile` (Say It).
On the owner's sentence each lost something (negated skiing read as an
interest; no Saturday; age 10 dropped; no budget). The converse model layer
(`provider.ts`, `dialogue.model.ts`) existed with cost accounting, but only
Say It used it, and production has no key.

A local model run (qwen3:14b) showed what a model does with hard facts when
trusted: it moved the day to the wrong Saturday, copied an example's $50 per
person, invented times from midnight, moved Vernon to SilverStar, invented a
shellfish allergy, and wrote that a museum "has step-free access".

## Decision (proposed)

1. **One planning turn for every experience** — `src/lib/converse/plan/`,
   `POST /api/plan`, `<PlanConversation>`. Scopes are the mountains and the
   Discovery towns; themes lean it (general, christmas, date-night, family,
   snow). Mountain pages mount it first.
2. **Words keep the facts; a model reads the meaning** (`trust.ts`). Date,
   times, money, counts, ages and place come from deterministic reading of the
   words; a model's number is accepted only where that number was said next to
   the right kind of word. Interests, moods, meals, avoids and stated needs
   come from the model too.
3. **A model chooses only among Atlas candidates and names them only as
   `{n}`.** Its sentences are kept only when every number and every claim
   about access, safety, money, diet or children is in the chosen record's
   own Atlas facts. One place is used once.
4. **Rules are the floor, never an error.** No key, a timeout, a refusal or
   the daily ceiling (`PLAN_AI_DAILY_USD`) answer by rules, and the meter says
   which answered.
5. **Category navigation stays deterministic.** Chips, the date strip and the
   category bar never call a model. A sentence goes to the planner when it
   asks for a day (`wantsPlan`), otherwise to its category as before.
6. **The page's date is the day planned.** Words that name a day move the
   page; a date chosen on the page re-plans; **+ My day** plans the page's
   day and never keeps a past one.

## Consequences

- A turn costs two small model calls (≈ $0.001 at gpt-4.1-mini, measured on
  the 12-request harness). A tap costs none.
- Passport now has a fourth sentence reader (`plan/read.ts`), deliberately a
  superset of the others for planning. Build a Day (`/go`) still uses its
  own; whether it adopts this planner is the owner's call (named, not
  resolved).
- Informs, does not answer, doctrine §15.13 (exact AI / deterministic
  boundaries): this records one boundary for planning.
- Reversible: delete the `planner` prop on the mountain ask box and the
  `MountainPlanner` mount; the API is then unused.
