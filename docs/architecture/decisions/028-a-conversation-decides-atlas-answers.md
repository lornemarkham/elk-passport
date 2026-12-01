# 028 — A conversation decides what to do; Atlas still answers

**Status:** PROPOSED (2026-11-29, mission 1202). Builds on ADR 027 (one
conversation engine) and ADR 005 (AI reads; Atlas decides). Built for the Say
It Lab (`/labs/talk`); no other experience uses it yet. Owner to accept or
reject.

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
- Realtime speech-to-speech is not adopted; see
  `docs/product/say-it/CONVERSATION.md` for the evaluation.

## Open

- Realtime voice (below) — owner, after real-device testing.
- Whether to adopt the same dialogue in Christmas, Date Night, Snow Day —
  owner (as ADR 027).
- Whether a definite command the words already read ("build me an evening
  with those", "save that") should hold against a model that answers with
  conversation instead. M1303 saw the local model (`qwen3:14b`) reply "I can
  help build an evening plan. Would you like…" where the words alone would
  have built it; today the model's `answer` outranks the read command
  (`route.ts`). Owner, with the cloud model's behaviour measured first.
