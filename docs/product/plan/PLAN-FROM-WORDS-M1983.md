# Plan a day from what somebody says (M1983, 2026-12-16)

Owner brief: _P0 — GIVE GO HAVE A DAY REAL INTELLIGENCE._ In a production
customer test on SilverStar, the sentence

> We're a family of four with two kids aged 6 and 10. Nobody skis. We have
> $200 to spend on Saturday, including lunch. What should we do?

only opened the restaurant category, because the mountain's ask box
(`routeAsk`, M1975) matched the word "lunch". The brief: "We want
intelligence, not keyword matching." Build it as a shared Passport capability,
not a SilverStar chatbot.

ADR: [029 — one planner, a model reads meaning and the words keep the facts](../../architecture/decisions/029-one-planner-a-model-reads-meaning-words-keep-facts.md) (proposed).

## What a person sees

On a mountain page (SilverStar, Big White: every `MountainHome`), a sentence
in the ask box that asks for a day (a "what should we do", money, something
they won't do, or two of who / when / a long sentence) opens **Plan your day**
under the controls instead of a category. A short ask still opens its panel
("coffee before first chair"), and one no panel answers still goes to
Discovery held to the mountain, as in M1975:

- **What I heard**, as chips: Saturday, Dec 19 · SilverStar · 4 people · kids
  6 & 10 · $200 incl. lunch · No skiing. A wrong chip is corrected by saying
  so ("actually Sunday").
- **A timed day** of Atlas records, each with why it suits them, its price as
  Atlas states it (or "price not listed"), and four actions: **+ My day**,
  **Swap** (the next Atlas candidate for that part of the day), **Not this**
  (re-plans without it) and **Directions**.
- **Notes** that say what is missing instead of hiding it: "Atlas lists no
  prices for these stops, so I can't check them against your $200", "Hours
  aren't listed for Pizza Gratta — check before you go", "Atlas holds only 3
  places around Kamloops so far — that's a gap in what we know, not a quiet
  town", "Left out: 6 outdoors, 3 skiing, 9 not for children".
- **Refine in words** ("make it cheaper and keep us indoors after lunch") or
  one-tap suggestions. Later words win; the rest stays.
- **Add the whole day to My day** (the village guide's day where the mountain
  has one, with Undo; elsewhere Build a Day, `/go?with=…&on=…`).
- A meter line: "Understood with AI (gpt-4.1-mini)…" or "Read by rules — AI
  isn't switched on here yet". Never silent about which it was.

Category chips, the date strip and the category bar stay deterministic,
instant and free. Only a sentence reaches the planner.

## How it works

One pipeline, `src/lib/converse/plan/`, behind `POST /api/plan`:

1. **Read** — `read.ts` reads the words with rules (the no-AI floor): date
   (weekday, "Dec 19", "the 3rd", weekend, tomorrow), times, party and ages
   ("aged 6 and 10", "kids 5 and 8", "grandparents"), budget (total, each,
   what it includes, free only), avoids (negated skiing, alcohol, indoors,
   "indoors after lunch", long drives), interests, meals, moods, town.
2. **Understand** (where a model is configured) — `model.server.ts` asks the
   existing converse model (`dialogue.model.ts` `call`, the same provider,
   timeout and token accounting as Say It) for the same JSON. `trust.ts`
   takes **meaning** from it (interests, moods, meals, avoids, a stated need
   such as a wheelchair or an allergy) and keeps **facts** from the words: the
   date, times, money, counts and ages are the rules' unless the model's number
   was literally said beside the right word; the place is never the model's.
3. **Retrieve** — `candidates.ts` reads the shared Discovery corpus
   (`discoveryPool`, the same shared slice every page reads) and keeps only
   Atlas records in the scope's radius that are open that day and fit what was
   said: children's ages through Atlas's own age evidence (`childFit`), no
   skiing, no alcohol, indoors, free only, over budget, turned down.
4. **Compose** — `compose.ts` lays a realistic day: meals at meal times,
   activities between, stated lengths, walk/drive time between stops, a ski
   day's hill blocks, kids' days ending by 4:30, a budget counted only from
   Atlas's stated prices per adult and per child.
5. **Choose and explain** (where a model is configured) — the model sees each
   part of the day with numbered Atlas options and their facts, picks one, and
   writes why. It may name a place only as `{n}`; a sentence that types a
   name, states a number Atlas didn't, or claims access, safety, money, diet
   or child suitability that the pick's own Atlas facts don't state is thrown
   away and the deterministic reason shown instead. One place is used once.
6. **Answer** — cards, timed stops, alternatives, notes, the budget sentence
   and next suggestions. The conversation lives in the person's tab
   (`sessionStorage`); the server keeps nothing and logs no words.

Scopes (`scopes.ts`) are every mountain in `DESTINATIONS` (walking) and every
Discovery town (25 km, driving), with themes **general, christmas,
date-night, family, snow** that lean what is offered. Any experience mounts
`<PlanConversation at=… theme=… date=… myDay="builder" />`.

## Cost, limits, fallback

- Same origin only; 20 turns a minute and 150 an hour per client; 20 KB body.
- Two model calls per worded turn (understand, choose; 320 and 520 output
  tokens max). Measured on the 12-request harness: 26 calls for 13 turns,
  21,269 tokens in and 3,407 out — about 1,640 in and 260 out per turn, or
  **≈ $0.001 a turn** at gpt-4.1-mini's listed price.
- Every call is logged as one `[plan-ai]` JSON line (route, model, tokens,
  ms, USD — no words). A per-instance daily ceiling, `PLAN_AI_DAILY_USD`
  (default $5), pauses the model and the meter says so.
- A tap (Swap, Not this) never calls a model.
- No key, a timeout, a refusal or the ceiling: the rules answer. Atlas down:
  "Atlas isn't answering right now", never an invented day.

## Dates, one day across the page (brief item 10)

- A date in the words moves the page's `?date=` (and so the date strip and
  every panel) to that day.
- Choosing another date on the page re-plans the same request for it.
- **+ My day** on any card plans the day the page shows (`withStop(…, day)`);
  a My day left from a past date is never kept, and the toast says when the
  day moved. The dock names the day ("My day · Sat, Dec 19 · 3 stops").

## Evidence (2026-12-16)

`plan.eval.test.ts` runs 12 substantially different requests (13 turns)
against the production Discovery corpus read 2026-12-16 11:42 (11,249
candidates): a non-skiing family with $200 and a refinement (SilverStar), a
couple's evening (Big White), a solo free day without alcohol (Vernon),
grandparents with a toddler (Kelowna), six friends skiing with après
(SilverStar), teenagers (Vernon), a Christmas family evening (Vernon), a date
night without alcohol (Kelowna), a rainy family day (Penticton), a non-skiing
partner (Big White), a wheelchair user (Vancouver) and students on $30
(Kamloops). Run both ways: rules only, and with a model (qwen3:14b locally —
there is no OpenAI key on this machine or in production). Every stop was an
Atlas record; no ski stop when skiing was ruled out; no pub when alcohol was;
a stated cost always came from Atlas's price words.

The owner's sentence, rules only: Brewer's Pond skating 10:00 → La Stella
lunch 12:11 → Silver Star Provincial Park; no skiing; "4 people · kids 6 & 10 ·
$200 incl. lunch". With the model the same day, and the why sentences come from
the model.

## Known limits

- **Production has no `OPENAI_API_KEY`** (probed 2026-12-16: `/api/labs/converse`
  meter `model: null`). Until the owner sets one in Vercel, production plans by
  rules — better than keyword routing, but the fuzzy meaning ("something
  low-key for my mum") is the model's job.
- Atlas lists few prices and hours: most days say "price not listed".
- Coverage is uneven: Kamloops 3 records within 25 km, Big White 46,
  Vernon 686. The planner says so.
- The spend ceiling is per server instance, not global.
- Build a Day (`/go`) has its own words-to-a-day reader. Two planners now
  exist; whether `/go` should adopt this one is an open question.

## M2011 — the planner's model is Vercel AI Gateway; pinned facts

- **Provider.** `planProvider()` (`lib/converse/provider.ts`): with a gateway
  key (`AI_GATEWAY_API_KEY`) or the deployment's Vercel identity (OIDC, read
  from `x-vercel-oidc-token` or `VERCEL_OIDC_TOKEN`) the planner calls
  `https://ai-gateway.vercel.sh/v1` — the Good Enough? pattern, no key to keep.
  Model: `PLAN_AI_MODEL`, default `google/gemini-2.5-flash`. `PLAN_PROVIDER=off`
  disables it. Without an identity it falls back to Say It's provider, then to
  rules. Spend: `[plan-ai]` log per call, `PLAN_AI_DAILY_USD` ceiling (per
  instance), rate limits unchanged. The meter reports `via: "gateway"`.
- **Pinned facts** (`plan/commitments.ts`, rules only; a model cannot move them):
  the window ("from 8am to 7pm"), "skiing until 1pm" (ends the skiing, not the
  day), meal times ("lunch at 1:30pm", "coffee before 9am", "late lunch"),
  places named ("drinks at Long John's at 4pm", resolved against Atlas by name;
  "no place called …" when absent), and "compare staying … versus driving"
  (`plan/stay.ts`: lodging by Atlas's own kind — a snowcat dinner tour is never
  a bed; unavailable facts listed, never estimated).
- Tests: `plan/acceptance.test.ts` (the acceptance sentence on the SilverStar
  corpus), `api/plan/route.gateway.test.ts` (stubbed gateway).

## Gateway verified live (M2014, 2026-12-17 03:09Z)

`6df02c6` shipped (runner release `passport-6df02c6-20261217025438`). One POST
of "Saturday at SilverStar, two of us, coffee early, lunch late, not too
expensive" (`at: "silverstar"`, `theme: "snow"`) to `gohaveaday.com/api/plan`
answered 200 with `meter`: `by: "model"`, `via: "gateway"`,
`model: "google/gemini-2.5-flash"`, `modelCalls: 2`, `costUsd: 0.005672`,
`poolSize: 11425`, and four stops, each an Atlas id (Coffee, Morning, Lunch,
Afternoon). So the Vercel AI Gateway is enabled for the project and the OIDC
identity reaches the function: the M2011 block is cleared.

Not resolved: **latency**. 14.4 s end to end (model 9.9 s over two calls, Atlas
4.1 s). `PLAN_AI_MODEL` is a Vercel environment variable (for example the
flash-lite variant); changing it needs the Vercel project, which this mission
did not touch. The "early coffee" request was placed at 10:00 a.m.; not
investigated.
