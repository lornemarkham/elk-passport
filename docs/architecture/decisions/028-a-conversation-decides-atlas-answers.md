# 028 — A conversation decides what to do; Atlas still answers

**Status:** PROPOSED (2026-11-29, mission 1202). Builds on ADR 027 (one
conversation engine) and ADR 005 (AI reads; Atlas decides). Built for the Say
It Lab (`/labs/talk`); no other experience uses it yet. Owner to accept or
reject. §6 was decided in mission 1309 (2026-12-01) under build mode FAST and
is in force; it is reversible by deleting one condition in the route.

## Context

The owner used Say It (M1183) in production and reported: speech cut off
early; pauses and "um" interrupted dictation; it felt like "search with a
microphone"; and asking about taking a five-year-old niece out produced a jazz
club, a hypnosis show and adult performances.

Measured causes (reproduced on the committed corpus before changing
anything):

1. **Speech** — `SpeechRecognition.continuous = false` ends the turn at the
   first pause, and the page then sent the words itself three seconds later.
2. **Search after every utterance** — every sentence that was not a card
   action became a search. "My niece is five" and "um, so" each returned a
   list.
3. **No child filter beyond a stated adults-only rule** — Atlas states an age
   rule for a few percent of places; silence passed, and silence is where
   jazz clubs live. Atlas's own `?childAge=N` verdict was never requested.

## Decision (proposed)

1. **A turn is wait, ask, answer, search or act** (`dialogue.ts`). Hesitation
   and unfinished thoughts _wait_ (the words stay in the box); a statement
   with no request, or a missing fact that changes the answer (a child's age),
   _asks_ one question, once; a question about a card on screen is _answered_
   from that card's facts; only a request _searches_. Decided
   deterministically so the Lab works with no model; a model, where
   configured, chooses among the same five.
2. **The profile is the conversation's memory** (`profile.ts`): who it is for,
   ages, hours, interests, what they will not do, what was already asked.
   Held in the session, validated field by field, read from the person's own
   words and added to by a model; never a fact about a place. Later words win:
   changing your mind (a date instead of a niece) starts the other outing
   clean.
3. **A child changes what may be offered** (`ageFit.ts`). Atlas is asked about
   the child's age (`?childAge`) and its verdict is used; without evidence a
   place is offered only if it is plainly a kind of place a child can go, and
   anything that reads as for grown-ups, and any dated event not for children
   or families (under nine), is withheld. Applied to cards and plans alike.
4. **A model writes sentences, never places** (`dialogue.model.ts`,
   `ground.ts`). It names a place only as `{n}`, which the server replaces
   with the Atlas title; a reply that types a name, says "card 3", or states a
   price, hour, distance or duration that is not in the facts it was given is
   discarded for the deterministic reply. Two calls on a search turn (decide,
   then present the real results); one otherwise. Credentials stay on the
   server; failure is silent and deterministic.
5. **Voice ends when the person ends it.** Continuous recognition, restarted
   when the browser ends a session, parts joined; **Done** sends, **Stop**
   leaves the words to edit; nothing is sent because of a pause. Spoken replies
   are interruptible (Stop talking, the mic, any new turn).
6. **A command the words read holds; a model is asked only about
   conversation** (M1309, `route.ts`). When the words read a definite
   command — save, remove, explore, directions, compare, build or change a
   plan, a filter, close — it runs as read and no model is called: the
   command is the person's, the engine already writes the sentence that
   confirms it, and a model that answers a command with conversation ("I can
   help build an evening plan. Would you like…", seen with `qwen3:14b` in
   M1303) has overruled the person, not helped them. This is ADR 005 applied
   to the person's own words. Likewise a turn the two hard rules already hold
   (hesitation; a child's age not yet asked) is not sent to a model, since
   whatever it said would be set aside. The model's domain is the rest: a
   statement, a question about a card, a request for ideas — where deciding
   wait / ask / answer / search and writing the sentence is the work.

## Consequences

- Without `OPENAI_API_KEY` the Lab asks, remembers, withholds and answers
  from facts, but its sentences are templated. With a key they are natural
  and the model also decides the move; the two hard rules (never search on
  hesitation, ask a child's age before offering anything) are kept in code
  whatever the model says.
- A model that is merely worse (8B local) degrades to the deterministic reply
  rather than to an invented place — verified, because it did try
  ("Vernon Nature Centre") during testing and was refused.
- Age filtering is conservative: some good places for children are withheld
  because nothing says they are for children. The reply says so.
- One more model call per search turn; ≈ $0.0015 at the default
  `gpt-4.1-mini` list price (not reconfirmed this session).
- §6 makes command turns as fast as the engine (under 0.15 s on the server,
  measured locally in M1309 against 2.5–8.5 s with the model asked), and
  cuts a conversation's model calls to the turns that need one. What is
  given up: a model's wording of a command's outcome ("That's a cozy café
  with… over 300 board games" for "the second one" becomes the card's own
  facts, "The Boarding House Cafe, 250 m away. A café in Vernon offering…").
- A model's time is its output. The reply contract is one or two sentences
  and only the fields a move needs, each call is capped (`MAX_TOKENS`, 280 /
  200), and a local thinking model is told not to think by request parameter
  (`reasoning_effort: "none"`; the `/no_think` prompt switch is ignored by
  Ollama 0.34 and cost 250–280 hidden tokens, three seconds, a call).
  Streaming the reply was considered and not adopted: a reply is checked
  whole against Atlas's facts (`ground.ts`) before it is shown or spoken,
  and a stream cannot be checked before it is heard.
- Realtime speech-to-speech is not adopted; see
  `docs/product/say-it/CONVERSATION.md` for the evaluation.

## Open

- Realtime voice (below) — owner, after real-device testing.
- Whether to adopt the same dialogue in Christmas, Date Night, Snow Day —
  owner (as ADR 027).
- ~~Whether a definite command the words already read should hold against a
  model that answers with conversation instead.~~ Decided as §6 (M1309),
  without waiting for the cloud model's behaviour: the rule costs nothing
  when a model would have agreed, and protects the person when it would not.
  Owner may reverse it.
- Whether the cloud model, once `OPENAI_API_KEY` is set in Vercel, meets the
  under-2 s turn the owner asked for with this contract; its calls have not
  been timed from here.
