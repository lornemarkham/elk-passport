# Say It — conversational discovery (Passport Lab, M1183 · corrected M1202)

> **M1202 correction:** speech no longer cuts off at a pause or sends itself
> (Done / Stop), a turn can wait, ask or answer instead of searching, the
> conversation remembers who it's for, and a child's age now reaches Atlas
> and filters what is offered. See [`CONVERSATION.md`](CONVERSATION.md) and
> ADR 028. Where this page says the sentence "goes on its own" after a
> breath, or that age suitability is not checked, that was M1183 and is no
> longer true.

`/labs/talk` · Labs → **Say It** · status **Experimental**

From the owner's brief _PASSPORT LAB — CREATIVE CONVERSATIONAL DISCOVERY_
(mission 1183, 2026-11-28): find and plan by typing, dictating, talking and
tapping — one experience, not a chatbot. Production Discovery (`/`,
`/discovery`) and the Day Builder (`/go`) are unchanged.

## What a person does

1. Opens `/labs/talk` on a phone. It asks _What kind of night are you after?_
   and offers five ideas to tap.
2. Taps the mic and speaks. Words appear while they talk; when they stop, the
   sentence sits in the box for a breath ("Send 3…") so it can be fixed, then
   goes on its own. Typing works the same way.
3. Gets a short spoken-length reply and numbered photo cards of real Atlas
   places — numbered so "the second one" means something on screen.
4. Keeps talking: _"that second one looks great"_ opens it, _"save that"_
   saves it, _"something closer"_ halves the circle, _"nothing outdoors"_,
   _"surprise me"_, _"hot chocolate near there"_, _"compare the first two"_,
   _"directions to that"_, _"build me an evening with those"_, then to the plan
   _"actually, let's get dinner first"_, _"remove the last stop"_, _"home by
   9"_.
5. Every card and plan stop also has buttons — Save, Directions, + Plan,
   Swap, Remove — that send exactly the same actions.

## One engine for every experience

`src/lib/converse/` is the shared capability (ADR 027, **proposed**):

| Piece                           | What it is                                                                                                                                                                                                           |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `actions.ts`                    | The action vocabulary: SEARCH · FILTER · SAVE · REMOVE · COMPARE · EXPLORE · BUILD PLAN · MODIFY PLAN · GET DIRECTIONS (+ close). Validated on arrival.                                                              |
| `interpret.ts`                  | Words → actions, deterministic. Resolves "the second one", "that", "the café", or a name, against what is on screen. Puts right what the readers misread (below).                                                    |
| `session.ts`                    | The session (sentences, saved ids, focus, compare, plan) and a pure reducer. Lives in the browser tab; the server keeps nothing.                                                                                     |
| `respond.ts`                    | Session + actions → the screen, over Discovery's pool: `answerAsk` (Discovery), `fitOccasion` (cozy, hot chocolate, Christmas), `buildDay` + `timelineFor` (Day Builder). Pure; tested against the committed corpus. |
| `model.ts`                      | Optional. With `OPENAI_API_KEY`, may pick which _listed_ card a pointing sentence meant. Never names a place.                                                                                                        |
| `useVoice.ts`                   | Dictation (browser speech recognition, else server transcription) and spoken replies (`speechSynthesis`).                                                                                                            |
| `/api/labs/converse`            | One turn. Same-origin, rate-limited (40/min, 400/h per client), 40 KB body cap, `no-store`, logs nothing said.                                                                                                       |
| `/api/labs/converse/transcribe` | Speech-to-text fallback with OpenAI `gpt-4o-mini-transcribe`, only with a key. 2 MB cap, 10/min. `GET` says whether it is available.                                                                                 |

Christmas, Date Night, Snow Day or the Day Builder can hand the same actions
to the same engine; each keeps its own page (doctrine §10, _shared capability
is not shared UI_). Nothing has been wired into them yet.

## AI and services used

| Use                     | Service                                                                                 | Cost                                                                                                   |
| ----------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Dictation (primary)     | The browser's own `SpeechRecognition` — Chrome/Edge (Google), Safari (Apple)            | Free to us                                                                                             |
| Dictation (fallback)    | OpenAI `gpt-4o-mini-transcribe`, server-side, only if `OPENAI_API_KEY` is set           | $0.003 / minute of audio (OpenAI pricing page, checked 2026-11-28)                                     |
| Understanding words     | Deterministic readers (this engine + Discovery's `readAsk` + Day Builder's `readBrief`) | Free                                                                                                   |
| Filling gaps / pointing | OpenAI `gpt-4o-mini` (`OPENAI_DISCOVERY_MODEL`), only if `OPENAI_API_KEY` is set        | ≈ $0.15 / $0.60 per 1M tokens in/out — **from an older snapshot of the pricing page; not reconfirmed** |
| Spoken replies          | The phone's own `speechSynthesis`                                                       | Free                                                                                                   |
| Places, events, plans   | Atlas `/discovery/candidates` (cached) + Day Builder                                    | Existing                                                                                               |
| Maps                    | OpenFreeMap tiles (as the adventure map); directions open the person's own maps app     | Free                                                                                                   |

**OpenAI Realtime and OpenAI TTS were evaluated and not used.** Realtime
speech-to-speech would hand the conversation to a model that can say things
Atlas never said (doctrine §3, ADR 005 _AI reads; Atlas decides_), costs
dollars per hour of audio, and needs a credential path to the browser
(ephemeral keys) that this mission may not add. Phone-native speech output
is free, offline-capable and instant; OpenAI TTS would sound better and is
the obvious next step if the owner wants it (one route, ~$15 per 1M
characters at the list price recorded in earlier missions — not reconfirmed).

### Estimated cost per discovery session

A session of ~10 turns:

| Configuration                                     | Estimate per session                            |
| ------------------------------------------------- | ----------------------------------------------- |
| No key (words only, browser dictation)            | **$0.00**                                       |
| Key set, browser dictation (Chrome/Safari)        | ≈ $0.001–0.002 (≈ 1,000 tokens per search turn) |
| Key set, server transcription (Firefox), 10 × 8 s | + ≈ $0.004                                      |

The Lab's _How this answer was made_ panel shows the per-turn and session
estimate live. Whether production has `OPENAI_API_KEY` is **not known from
this checkout**; the panel says "no model configured" when it does not.

## Measured (2026-11-28, Metatron, production build, Atlas stand-in serving the production corpus of 2026-11-23, 6,851 candidates)

- **Engine per turn:** 3–20 ms for searches, saves, focus and compare; 60–90
  ms when a plan is built or revised (in-process, `respond`).
- **Round trip on the server:** ≈ 160 ms for a search with a warm corpus.
  A cold corpus read is Atlas's own 6–19 s (the same cache Discovery uses).
- **Recommendation quality** (judged by hand on the brief's sentences, prod
  corpus):
  - _Night for two, 4–10 pm, food + another activity_ → Silver Star Foothills
    (viewpoint, "drives in the wilderness") then Pallino's (Italian), times
    from 4:15 pm, home ≈ 10 pm, flagged "tight". "Dinner first" swaps the two
    and nothing else. "Make it cheaper" says honestly it can't — Atlas holds
    almost no prices.
  - _Cozy hot chocolate (Vernon)_ → Cotton's Chocolates, The Boarding House
    Cafe, Teassential, Ratio, Bean Scene… each with why ("a café — hot
    chocolate's a good bet, though Atlas doesn't list a menu").
  - _Three hours, two kids, cheap, Christmassy_ → the German Christmas Market
    (dated to the day) first; only things Atlas ties to Christmas.
  - _At SilverStar, walking distance_ → Tube Town, Silver Star Mountain
    Resort, BX Creek, all within 1.5 km of the village.
- **Transcription quality: not measured.** A headless browser has no
  microphone; the e2e suite scripts the recogniser. Real-voice quality on
  the owner's phone is the next measurement — the panel shows the
  recogniser's own confidence per turn.

## Mobile compatibility

| Browser                               | Voice in                                                                           | Voice out                |
| ------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------ |
| Chrome on Android                     | Browser recognition (live words)                                                   | Yes                      |
| Safari on iPhone (iOS 14.5+)          | Browser recognition (Siri's service)                                               | Yes, after the first tap |
| Chrome on iPhone                      | Uses Safari's engine — should work; unverified                                     | Yes                      |
| Firefox (Android / desktop)           | Server transcription if a key is set, else keyboard (the keyboard's own mic works) | Yes                      |
| In-app browsers (Facebook, Instagram) | Often no recognition; same fallback                                                | Varies                   |

Verified only in emulation (Pixel 7 and a 390 × 844 phone viewport in
Chromium, plus desktop). **Not yet run on a real phone** — that is the
owner's step 1–7 tonight.

## What it reads differently from Discovery — and a bug found there

- "Nothing outdoors" — Discovery's `readAsk` reads it as **outdoors** (a
  negation bug in production Discovery; not changed here, reported). The Lab
  reads it as indoors.
- "I'm picking her up at 4pm" → a start time; "she has until 10pm" → home by;
  "Christmassy" → Christmas; "doesn't like being cold" → somewhere warm (a
  preference, not a ban on the outdoors).
- "SilverStar" (one word) is now an alias of the Silver Star town in
  `towns.ts`, so every experience that reads towns understands it.

## Production check (M1225, 2026-11-29)

Tested from outside on gohaveaday.com at 1280 and 390 px wide (Chromium; voice
by a scripted recogniser; no real microphone). Put right and shipped:

- "The second one" said on its own was read as a new search; it now opens
  the second card (as "that second one looks great" already did).
- "Something closer" and "nothing outdoors" answered word for word as the
  search before them; the reply now starts with what changed
  ("Closer — within 15 km: …", "Indoors: …").
- "Build me an evening" ignored "nothing outdoors" (parks at 8 pm) and what
  had been saved; the plan now keeps both. A saved event that isn't on that
  day is left out, and the plan says so.
- "Is they more into animals…" → "Are they…".
- The plan/cards map never drew in production ("Worker failed to load"):
  `StopsMap` now points MapLibre at the same-origin worker the lights map
  uses. This also fixes the map in the adventure journey.
- "Christmassy" with fewer than three Christmas things near offered a jazz
  club and arenas; it now offers what Atlas ties to Christmas, even one, and
  says so when there is none.
- A turn still out after 1.5 s says "Asking Atlas…". The first answer for a
  new child's age (or a cold server) is Atlas's whole corpus read, measured at
  10–18 s in production; later turns run in about 0.4 s.

Seen and **not** changed: production has no `OPENAI_API_KEY` (every turn's
meter says `by: words`, `model: null`), so the model-grounded replies of M1202
are not live — words only; the home page `/` logs mixed-content image warnings
and a React hydration error (#418), which are outside this Lab.

### Continued (M1245, 2026-11-30)

- **The cold first turn starts earlier.** Opening the page now sends
  `POST /api/labs/converse { warm: true }`, which starts Atlas's corpus read
  and answers `202` at once (`after()` keeps the function alive until the read
  lands). The first thing said joins a read already under way instead of
  starting one, so the 10–18 s is spent while the person reads the starters
  and types. The read itself is still Atlas's to make faster; a new child's
  age is still a fresh per-age read.
- **Every MapLibre map shares the worker fix** (`src/lib/maps/worker.ts`):
  the Venue, People and Arrivals maps had the same "Worker failed to load"
  fault as this Lab's map, and now call the same helper.
- **The two home-page faults are fixed** outside this Lab: a picture's
  `http://` address is asked for over HTTPS (`secureUrl`, in `sizedImage` and
  the Atlas mapper), and `dayOf` reads the Okanagan calendar day in every
  runtime, so the server and the browser agree on "Tomorrow" and React no
  longer throws the cards away (#418).

### Continued (M1303, 2026-12-01)

- **The browser suite is green on a warm production build: 20 of 20**
  (`E2E_ATLAS=1 E2E_PORT=3120 npx playwright test e2e/labs-talk.spec.ts
--workers=2`, Atlas stand-in serving the production corpus of 2026-11-28).
  The 13 failures M1261 saw were not the page's: the route allows one client
  40 turns a minute, the whole suite arrived from `127.0.0.1` in parallel,
  and every "timed out" assertion was waiting on a turn the route had
  answered `429`. Each test now speaks from its own `x-forwarded-for`
  address (the header the route reads behind Vercel), so each is held to the
  limit one person meets. Nothing in the page or the route changed.
- **Turn latency, measured on the real path.** Production, warm, no model
  (`gohaveaday.com`, 2026-12-01): a search turn answers in 0.29–0.54 s
  round trip, 34 ms of it on the server. A **cold** per-age Atlas read is
  still 12.3 s (`childAge=7`, `atlasMs: 12316`): Atlas's to make faster
  (M1245). The cloud model path cannot be timed until `OPENAI_API_KEY` is
  set in Vercel; its floor is the figure above plus the model's own time.
- **Local model (`CONVERSE_PROVIDER=local`, `qwen3:14b`, Ollama on an RTX
  5080), production build on Metatron, seven-turn conversation, twice:**
  pointing and answering turns ("the second one", "is it far?", "save
  that") take 2.0–3.4 s, almost all of it the model (`modelMs`); turns that
  make the model write a presentation or a plan take 5–16 s; the very
  first call after Ollama has been idle hits the 12 s dialogue timeout
  (`OPENAI_CONVERSE_TIMEOUT_MS`) and the turn falls back to the words. The
  under-2 s target is not met locally; the time is generation, so it needs
  a shorter reply contract or streaming, not a model swap (M1261 found 8B
  no faster).
- **Seen, not changed:** with the local model, "build me an evening with
  those" was answered as conversation ("I can help build an evening plan.
  Would you like…") instead of building the plan the words alone would
  have built. The model's `answer` move outranks a definite command the
  words already read. Whether a read command should hold against the model
  is a question for ADR 028, recorded there as open.

### Continued (M1309, 2026-12-01)

- **Production `df1cf61` verified:** `/badminton` registers its Service Worker
  at scope `/badminton` from `/badminton-sw.js` with no console error, at
  1280 and 390 (`~/scratch/m1303/sw-check.mjs https://gohaveaday.com`).
- **ADR 028 §6 decided:** a command the words read runs without a model;
  hesitation and the age question are not sent to one either.
- **Local turn time cut to under 2 s on every turn** of M1303's seven-turn
  conversation (12.2–16.3 s → 1.2 s on the first search; commands 2.5–8.5 s →
  under 0.12 s; answers 1.9–5.0 s → 0.5–0.9 s). Three causes, measured with
  Ollama's own timing and each fixed: hidden thinking (the request now says
  `reasoning_effort: "none"`; the `/no_think` prompt switch is ignored by
  Ollama 0.34), a long reply contract (one or two sentences, only the fields
  a move needs, capped at 280 / 200 tokens), and model calls on turns where
  the answer could not count. Details and the before/after table: [`CONVERSATION.md`](CONVERSATION.md),
  _Turn time, measured and cut_.
- The meter now shows tokens in and out per turn, and how many replies the
  cap cut short.

## Honest limits

- Atlas holds almost no prices or menus; "cheaper" can only prefer places
  that say they are free, and says so.
- Distances are straight lines from Atlas coordinates; plan times are the Day
  Builder's allowance per drive ("about"), not routed.
- (M1183, fixed in M1202) A child's age was not sent to Atlas. It is now:
  `?childAge` when an age has been said, and a conservative child filter on
  cards and plans.
- No video: Atlas holds none we are authorised to show, and immersive video
  is the fenced Inspiration work (doctrine §13).
- Saves land in My Stuff only for a signed-in person; otherwise they live in
  this tab's session and the page says so.
- Weather is not yet read (the Day Builder can take it; the Lab does not
  fetch a forecast).

## Tests

- `src/lib/converse/converse.scenarios.test.ts` — the brief's sentences on
  Atlas's committed corpus (2026-10-24), 20 tests.
- `src/lib/converse/session.test.ts`, `src/app/api/labs/converse/route.test.ts`
  — tampered input, guards, rules.
- `e2e/labs-talk.spec.ts` — the owner's seven steps by voice on phone,
  phone-sized and desktop; mic blocked; no speech engine. Needs
  `E2E_ATLAS=1` and an Atlas stand-in.

Screenshots: `phone-2-hot-chocolate.jpg`, `phone-3-second-one.jpg`,
`phone-4-evening.jpg`, `phone-5-night-for-two.jpg`, `phone-6-compare.jpg`.
