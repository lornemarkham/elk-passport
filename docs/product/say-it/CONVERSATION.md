# Say It, as a conversation (M1202)

Correction of the Lab after the owner used it in production (2026-11-28).
`/labs/talk` stays in Labs. Conventional Discovery (`/`, `/discovery`) and the
Day Builder (`/go`) are unchanged. Decision record: ADR 028 (proposed).

## What the owner reported, and what was found

| Report                                            | Cause (reproduced first)                                                                                                                                                               | Fix                                                                                                                                                                                                       |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Speech cuts off early                             | `continuous = false`: Chrome/Safari end the turn at the first ~1 s pause. Then the page auto-sent after a 3 s countdown.                                                               | Continuous recognition; restart whenever the browser ends a session; join the parts; send only on **Done**.                                                                                               |
| Pauses and "um" interrupt                         | Same. Hesitation was also searched.                                                                                                                                                    | `um/uh/er/hmm` dropped from the words; hesitation or an unfinished sentence is _held_ (nothing kept, words stay in the box).                                                                              |
| "Search with a microphone"                        | Every sentence that was not a card action was a search. No memory but the last 8 sentences.                                                                                            | wait / ask / answer / search / act policy; a profile that remembers; questions about a card answered from its facts; one follow-up question after results.                                                |
| Niece (5) → jazz club, hypnosis show, adult shows | The only child test was a _stated_ adults-only rule. Atlas states ages for few places; silence passed. The Lab never asked Atlas for `?childAge`. "this Saturday" pulled dated events. | `ageFit.ts` + `?childAge`: asks her age first; offers only what Atlas says welcomes her or is plainly a place a child goes; withholds adult-reading names and un-evidenced events; also applied to plans. |

Before: _"I want to take my five-year-old niece out this Saturday"_ → one card,
"Anthony D'Alessandro Quartet at the Vernon Jazz Club".
After (committed corpus): asks _"How old is she?"_ (or, with the age said,
goes straight to) Polson Park, Alexis Park, Allan Brooks Nature Centre, the
Museum and Archives — each saying why, with "Atlas doesn't state ages for most
places" and one question ("animals, making things, or running around?").

## What changed

- **Natural voice** (`useVoice.ts`, `TalkLab.tsx`): continuous listening, up to
  5 minutes a turn (90 s of nothing closes a forgotten mic); a running clock;
  **Done** (send) and **Stop** (keep words, send nothing); nothing is sent on a
  pause. Spoken replies go a sentence at a time (Chrome silently cuts a long
  utterance at ~15 s) and stop at once on **Stop talking**, on the mic, or on any
  new turn. Server-transcription fallback records up to 2 minutes.
- **Conversation** (`dialogue.ts`, `profile.ts`): wait · ask · answer · search ·
  act. Remembers who it's for, ages, hours, likes, dislikes, what it already
  asked ("I've got: a 5-year-old niece · this saturday · likes animals" is on
  screen and in the session). Changing your mind (a date instead of the niece)
  starts the other outing clean. A long date gets dinner and says so.
- **Model** (`dialogue.model.ts`; `OPENAI_API_KEY`, `OPENAI_CONVERSE_MODEL`,
  default `gpt-4.1-mini`): decides the move, learns the profile, writes the
  spoken sentence about the real results. Server-side only.
- **Grounding** (`ground.ts`): a model may not type a place — it writes `{n}`;
  prices, hours, distances, durations must be in the facts given; otherwise the
  reply is dropped for the deterministic one. Atlas supplies every card, fact
  and plan.
- Kept as they were: cards, map, compare, focus sheet, saving, plan panel,
  directions, the same action engine. They update every turn.

## Acceptance tests

All run on the committed Atlas corpus without a server or key
(`conversation.acceptance.test.ts`, 14), the voice hooks
(`useVoice.test.tsx`, 8), policy/profile/grounding units (`dialogue.test.ts`,
20), the route with a faked model (`route.model.test.ts`, 6), and in a browser
(`e2e/labs-talk.spec.ts`).

| Owner's test                              | Evidence                                                                                                                                           |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Taking a five-year-old niece out          | Asks age; then only child-fit places; none match jazz/hypno/comedy/pub/brewery; follow-up _"Is the first one far?"_ answered without a new search. |
| First date, 4 PM–10 PM                    | "4 to 10" → 4–10 pm remembered; "Plan 4 pm – 10 pm" offered; plan starts 4:xx, home ≈ 10, includes a dinner stop and says it put dinner in.        |
| Christmas afternoon with children         | Plan drawn only from child-fit places; asks the ages _after_ showing the plan; "they're 4 and 7" re-measures for the 4-year-old.                   |
| Speaking 60 s with natural pauses         | Fake recogniser ending three sessions mid-thought: parts joined, nothing sent until Done. A 60-second ramble is one turn, profile extracted.       |
| Changing your mind                        | Niece → "forget her, first date" drops kids, likes and old results; age correction ("actually six") replaces five.                                 |
| Follow-up questions about recommendations | Distance / hours / price / age answered from the card; "Atlas doesn't state hours" when it doesn't.                                                |
| Interrupting spoken responses             | `speechSynthesis.cancel` on Stop talking, on the mic, on any new turn; replies are sentence-chunked so it lands between sentences.                 |

## Realtime conversational voice: evaluated, not adopted yet

|                            | **Built here** — browser STT → server model → card engine → browser TTS                                                                                                                                    | **OpenAI Realtime** (speech-to-speech, WebRTC)                                                                                                                                                                                |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Voice-to-voice latency     | STT live (free, on-device/vendor) + 2 model calls (≈ 1–2 s each at `gpt-4.1-mini`, **expectation — not measured against OpenAI from here**; a local 8B model measured 2.7–11.8 s per call) + TTS start ≈ 0 | ≈ 0.3–0.8 s (vendor figure, not measured)                                                                                                                                                                                     |
| Interruption               | By tap, by mic, by typing. Not by voice _while it is talking_ (the phone's mic hears its own speaker).                                                                                                     | Native barge-in with echo handling                                                                                                                                                                                            |
| Natural pauses             | Handled by us (continuous restart, Done)                                                                                                                                                                   | Server VAD; "semantic VAD" modes reduce cut-offs                                                                                                                                                                              |
| Grounding in Atlas         | **Structural**: cards, facts, plans come from the engine; model writes `{n}`; replies validated                                                                                                            | Must be done with tool calls (`search_atlas`) and a prompt; the _spoken_ output can't be post-validated before it is heard                                                                                                    |
| Cost                       | ≈ $0.0015 per search turn; a 10-turn session ≈ $0.01 (list price, not reconfirmed)                                                                                                                         | Audio tokens: roughly $0.06/min in + $0.24/min out at the `gpt-realtime` list price I recall ($32/$64 per 1M audio tokens), ≈ $0.30/min; a `-mini` model ≈ a third. **Not reconfirmed this session.** A 10-minute chat ≈ $1–3 |
| Credentials                | Key stays server-side                                                                                                                                                                                      | Needs a server route minting short-lived client secrets; key still server-side                                                                                                                                                |
| Works with no key          | Yes, degraded (templated sentences)                                                                                                                                                                        | No                                                                                                                                                                                                                            |
| Verifiable on this machine | Yes, end to end                                                                                                                                                                                            | No (no key, no real device)                                                                                                                                                                                                   |

**Recommendation:** keep this pipeline as the foundation. The owner's complaint
was that it behaved like search, not that it was slow; that is a dialogue
problem, now addressed and testable. Spend on the _voice_ next, in this order:
(1) a better spoken voice (OpenAI `gpt-4o-mini-tts`, ≈ $0.015/min, one route —
**not built**: the phone's own voice is used), then (2) a Realtime spike behind
the same actions (a `search_atlas`/`act` tool that calls this route), only
after the owner has spoken to the new Lab on a real phone and says the delay,
not the dialogue, is what is missing.

## Turn time, measured and cut (M1309, 2026-12-01)

The owner asked for a fast, responsive conversation; M1303 measured the local
model path (`CONVERSE_PROVIDER=local`, `qwen3:14b`, Ollama 0.34.2 on an RTX
5080, production build, Atlas stand-in serving the production corpus) at 2–16 s
a turn and said the time was generation, not the model's size. Taking that
apart with Ollama's own per-call timing found three causes, each fixed:

1. **The model was thinking.** The `/no_think` prompt switch is ignored by this
   Ollama; every call carried 250–280 hidden reasoning tokens (87 tokens/s, so
   ≈ 3 s) before the JSON, and with the cap below in place "she is five" spent
   the whole cap thinking and said nothing. `reasoning_effort: "none"` on the
   request turns it off (`provider.ts` `thinkingOff`; local thinking models
   only, the cloud refuses the parameter). Same prompt, direct: 3.2 s / 280
   tokens → 0.48 s / 36 tokens.
2. **The reply contract was long.** Decide was writing a three-sentence reply,
   four chips, a full profile and a brief — 500+ tokens on a search turn. It
   now asks for one or two sentences and only the fields the move needs, and
   every call is capped (`MAX_TOKENS`: decide 280, present 200). A reply the
   cap cuts is not used and the meter says so ("cut short").
3. **The model was asked on turns where its answer could not count.** Commands
   the words read (save, explore, build a plan…) and turns the hard rules
   hold (hesitation, the age question) now run without a model: ADR 028 §6.

The same seven-turn conversation, server round trip, same machine, model
already loaded, two runs each:

| Turn                                        | M1303 (before) | M1309 (after)   | What answers now        |
| ------------------------------------------- | -------------- | --------------- | ----------------------- |
| "Find somewhere cozy for hot chocolate"     | 12.2–16.3 s    | **1.2 s**       | model (decide, present) |
| "the second one"                            | 2.5–3.1 s      | **0.01–0.02 s** | words (explore)         |
| "is it far?"                                | 1.9–2.6 s      | **0.5–0.8 s**   | model (answer)          |
| "save that"                                 | 2.9–3.4 s      | **0.01 s**      | words (save)            |
| "I want to take my niece out this Saturday" | 6.8–10.8 s     | **0.02–0.04 s** | words (asks her age)    |
| "she is five"                               | 3.5–5.0 s      | **0.7–0.9 s**   | model (answer)          |
| "build me an evening with those"            | 5.4–8.5 s      | **0.03–0.11 s** | words (plan built)      |

Every turn is under the 2 s the owner asked for, on this machine. Opening the
page now also wakes the local model (one token), so the first turn no longer
meets the 12 s timeout after Ollama has unloaded it. What this does not show:
the cloud model's time, which cannot be measured until `OPENAI_API_KEY` is in
Vercel; its generation is several times faster than the local card and the
same contract applies. **Seen, not changed:** with thinking off the local
model answers "she is five" with a sentence ("Great! For a five-year-old, we
can look for places that are kid-friendly…") rather than searching, so the
hot-chocolate cards stay on screen until the person asks; the deterministic
path would have searched child-fit places at once. That is the model's choice
under §1 and a question of wording quality for the owner's first real
conversations.

**Streaming** the reply was considered and not adopted: `ground.ts` checks a
reply whole — every `{n}`, every number — before it is shown or spoken, and a
stream would be heard before it could be checked. With the causes above fixed
there is no turn left where streaming would buy more than it costs.

## Cost, as built

Per turn, with a key (default `gpt-4.1-mini`, list price in `model.ts`, not
reconfirmed): decide ≈ 1.5 k tokens in / 150 out ≈ $0.0008; present on search
turns ≈ $0.0007. The Lab's "How this answer was made" panel shows the real
token counts per turn and per session. Without a key: $0.

## Limits that need a real device (not provable here)

1. **Does Chrome on the owner's Android keep listening through pauses?** Tested
   against a fake recogniser that ends sessions the way Chrome does. Chrome's
   own behaviour (ending a session after ~7–8 s of silence, the restart chime
   on some Android versions, an occasional repeated phrase) can only be judged
   on the phone.
2. **Safari on iPhone**: continuous recognition exists but is less reliable;
   it re-asks microphone permission per session on some iOS versions. If it
   does, the Lab will hear less than the owner says — the Stop/Done controls
   and typing remain.
3. **Barge-in by voice** while it is speaking is not supported (echo); tap.
4. **Voice quality** of replies is the phone's own `speechSynthesis`.
5. **Model quality**: the live model path was exercised here only with a local
   8B model (plumbing, grounding refusals), not with OpenAI. First production
   conversations should be read for wording, and the meter shows what each
   cost. Whether production has `OPENAI_API_KEY` is unknown from this checkout.
6. **Age evidence**: Atlas states ages for few places. The Lab is therefore
   conservative and will withhold some good places; the reply says why.
7. Atlas has no verified prices, hours or availability for most places; the
   Lab says "Atlas doesn't state it" rather than guessing.
