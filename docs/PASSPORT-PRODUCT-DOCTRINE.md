# Passport Product Doctrine

> **THIS DOCUMENT IS PRODUCT AUTHORITY.**
>
> Before changing Passport product behaviour, read this document.
>
> Do not infer Passport's purpose solely from the current UI, routes, data
> model, tests, or implementation. The current implementation represents
> experiments and historical decisions. It is **evidence**, but it is not
> automatically **product intent**.
>
> If implementation and this doctrine appear to conflict, **stop and name the
> conflict**. Do not silently treat the implementation as truth, and do not
> silently treat the doctrine as a licence to rewrite working code.

**Established:** 2026-10-10, from roughly three months of product conversation
that existed almost entirely in chat. That is why this file exists. Future
humans and agents should stop rediscovering the product from scratch, or
inferring it from whatever UI happens to be deployed that week.

**How to change it:** when a product decision becomes canonical, update this
document. When a decision _overturns_ a point here, update the point and record
the decision separately (`docs/architecture/decisions/`). An open question
answered honestly is an edit to §15. Do not let this file drift into being a
historical artifact like the four vision documents it supersedes — see §17.

---

## 1. What Passport is for

Passport is **not primarily**:

- a directory
- a search engine
- a list of attractions
- a bookmark manager
- a trip-planning spreadsheet
- an itinerary app
- an AI chatbot
- a prettier Atlas browser

Passport can _do_ several of those things. None of them is what it is **for**.
Treating any one of them as the mission optimises for the wrong thing, and each
is an easier product to build than the real one — which is exactly why the drift
happens.

**Passport exists to help a person discover a life, a day, or an experience
worth getting excited about — and then to help them actually live it.**

Shorthand:

> Passport helps you discover a day worth getting excited about — and then
> helps you actually live it.

That wording is not final marketing copy. **The product idea matters more than
the slogan.**

### The feeling

Passport should be capable of producing, in a real person:

> "**OH SHIT.** I never thought of that."
>
> "**DO IT. DO IT. DO IT.**"
>
> "I am going to have a hell of a day."

The _generic_ Passport experience — the sober, everyday one — should already
create the confidence that **something good is about to be found**. The future
Inspiration experience (§13) should be far more emotionally powerful than that.

### The measure of success

Not "user clicked a recommendation." Not session length. Not conversion.

The measure is the moment at the end of a real day — tired, a bit dirty, sitting
by a fire — when someone says:

> _"Holy shit. That was one hell of a day."_

Every other metric is at best a shadow of that one. **Where a shadow metric and
the real one disagree, the real one wins.**

This is not new. It is the measure recorded in `archive/13-philosophy.md`,
written before Atlas existed in its current form, and restated in
`../../project-management/brand-principles.md`. Three months of thinking have
not moved it. Treat it as settled.

---

## 2. The canonical human loop

```
DISCOVER → REACT → COLLECT → SHAPE → COMMIT → LIVE → ADAPT → REMEMBER → LEARN
                                                                          ↓
                                                        (back into DISCOVER)
```

It is a **loop, not a funnel**. It has no end state. Each stage below says what
it means and what must not be collapsed into something adjacent.

Most of the product's real value is in the second half. Anyone can build
DISCOVER. Almost nobody builds LIVE and ADAPT.

---

### 2.1 DISCOVER

The person encounters **possibilities**.

This is not merely database search. See §12 — "search results" is probably the
wrong mental model entirely.

**A first-time user may provide almost nothing.** Passport can reasonably know
or derive, without asking:

- location
- current date and time
- time of day
- weather and environmental conditions

**Do not put a questionnaire between the human and possibility.** No long
onboarding before discovery starts. The person should encounter possibility
quickly, from whatever context already exists.

Over time, Passport should ideally know much more:

- that the person likes adventure
- that they previously chose things while with a five-year-old niece
- what they loved, and what they rejected
- what they saved
- previous plans
- **what they actually did**
- typical driving tolerance
- interests
- equipment and possessions, where legitimately available
- recurring companions and group context
- constraints and tendencies learned over time

The long-term aspiration is deliberately ambitious: **know as much useful,
legitimate context as possible, in order to make this person's day better.**

> The ambition was expressed in conversation as wanting Passport to know your
> body temperature if that legitimately helped.

That is a statement of **ambition**, not a work item. It is recorded so nobody
mistakes the ceiling of this product for swipe gestures and a filter bar. It is
**not** an instruction to implement body-temperature tracking, now or soon.

#### Cross-ELK context

Passport may eventually benefit from other ELK products. If something like
"ELK Wrench" knows the person owns a dirt bike, a RAM 1500, an airplane, skis,
or camping equipment, that context helps Passport understand which possibilities
are **realistically available** to them.

This is long-term ecosystem thinking. **Do not tightly couple Passport to
hypothetical products now.** Preserve the idea; build nothing for it yet.

---

### 2.2 REACT

**Reactions are extremely important.** A person's interaction with possibilities
is how Passport learns.

These signals are materially different from one another:

| Reaction                                 | What it means                                  |
| ---------------------------------------- | ---------------------------------------------- |
| **FUCK YES / I want this**               | Strong desire                                  |
| Not for me                               | Taste signal — negative                        |
| Not today                                | Feasibility signal — says nothing about desire |
| Interesting, show me more                | Curiosity, not commitment                      |
| More like this                           | A direction                                    |
| Save this for later                      | Deferred intent                                |
| I already did this                       | History                                        |
| Absolutely someday, but impossible today | **Desire and feasibility disagreeing**         |

**Do not collapse desire and present feasibility into one boolean "saved"
state.** The canonical example: heli-skiing may be an absolute _fuck yes_ and
simultaneously impossible inside today's four free hours. Both facts are true,
both are useful, and a single `saved` flag destroys one of them.

**Passport cannot read minds.** The human must provide signals, through explicit
reaction or observable interaction. Over time, behaviour can improve
recommendations — see §5 on not turning observation into fact.

---

### 2.3 Visual emotion, and real-world truth

**Photos and video matter enormously.** This was named explicitly as one of the
strongest triggers of desire.

> A gorgeous waterfall or a natural hot spring may create enough desire that
> somebody is willing to _"climb mountains to get there."_

Discovery must not be treated as text-only information retrieval. **Emotional
media is a first-class part of the product, not decoration.**

And at the same time, real-world information decides whether a beautiful thing
is a _good recommendation right now_:

- cost
- weather
- open or closed
- seasonality
- accessibility
- crowds
- distance
- duration
- reservations
- age appropriateness
- who the person is with
- safety
- practical requirements

**A beautiful thing that is closed, impossible, inaccessible or inappropriate is
not a good recommendation for the current plan.** Both halves are required.
Beauty without feasibility is a tease; feasibility without beauty is a
directory.

---

### 2.4 COLLECT — let people want too much

People should be allowed to **collect possibilities before reality eliminates
them.**

Passport supports two broad discovery attitudes, and must not be permanently
forced into either:

- **CONSTRAINED** — _"I have four hours. Show me what can actually fit."_
- **BLUE SKY** — _"Show me awesome shit. I'll worry about reality later."_

Someone might collect possibilities for a year and only later say _"I have 30
minutes."_ **That is allowed.**

**Desire is useful information even when the thing cannot be done today.** A
heli-skiing experience excluded from this afternoon's plan is still something
this person wants. It belongs to them, not to the plan that rejected it.

---

### 2.5 SHAPE — turn possibility into a real day

Once enough possibilities exist, Passport helps shape reality against
constraints: available time, must-be-home time, distance and driving, geography,
weather, opening hours, reservations, cost, companions, children, accessibility,
hunger and meal timing, energy, equipment, transportation, practical sequencing,
seasonal availability — and anything else that actually bears on the day.

Passport should intelligently recommend a schedule. The shape of it:

> "You have four hours.
>
> Heli-skiing is out.
>
> The museum pulls you too far in the wrong direction.
>
> Do coffee → waterfall → brewery.
>
> Leave at 8:40.
>
> You'll be home around 12:50."

**The human remains in control.** They can drag, remove, add, reorder,
constrain, reprioritise, speak in natural language, and eventually use voice:

> "Okay, I love it, but my friend is allergic to shellfish and we have to be
> home by 9 PM. Just adjust those two things."

Passport should update the plan intelligently from that. Note what the sentence
contains: a hard constraint, a soft one, and an explicit instruction to **leave
everything else alone**. Honour all three.

---

### 2.6 COMMIT — a bookmark becomes an intention

One of the largest product ideas in Passport:

> **SAVE IS NOT THE END.**

The loop is **not** `search → bookmark → forget forever`.

The current board/saved system is closer to bookmarks than it should be. Once a
person decides _"Yes. I intend to do this,"_ that must become a meaningful
**commitment / plan** state — different in kind from having saved it.

> Passport should help people **find things → want things → actually do the
> freaking things.**

**A saved list that becomes a graveyard of forgotten links is product failure.**
Not a missing feature — a failure of the thing Passport is for.

---

### 2.7 LIVE — START is a mode change

Among the biggest ideas in the product:

> **When the person presses START, Passport does not end.**

START is a **mode change**. The person is now _living_ the experience, and
Passport should remain useful while **reducing** unnecessary phone use (§7).

Live context may include: what is next, timing, directions, parking, entrances,
ticket information, current weather, delays, closures, useful hints, practical
reminders, current reviews and local knowledge, things newly discovered nearby,
the person's own notes, photos and video captured by the group, feedback,
estimated arrival, estimated duration, and whether the rest of the plan still
works.

**Passport helps a person live the day. It is not itinerary software.**

---

### 2.8 ADAPT — real life changes

**Plans are not sacred.** Humans change their minds, and reality does not
consult the schedule.

Real examples of what Passport must absorb:

- _"Lunch plans changed. We're going to be late. Are we still good for the museum at 3?"_
- _"We ran into my buddy who owns this restaurant and he's giving us free drinks."_
- _"We found a magical place you didn't tell us about."_
- _"We're hungrier than expected."_
- _"We spent two hours here instead of one."_

Passport should recompute and adjust intelligently.

> **The plan serves the human. The human does not serve the itinerary.**

**Adaptive replanning may ultimately be more valuable than initial itinerary
creation.** Most products can produce a plan. Almost none can survive contact
with the actual day.

---

### 2.9 REMEMBER

Passport should understand **what actually happened** — not merely "user clicked
waterfall."

Useful outcome context: wanted it, planned it, actually did it, skipped it,
abandoned it, loved it, hated it, would do again, too crowded, unexpectedly
great, the duration was wrong, who they were with, practical corrections,
photos, videos, notes, new discoveries, things saved for another time.

The distinction between **WANTED / PLANNED / DID / LOVED** is important. **Do
not flatten those into one interaction state.** (Naming them is an open
question — §15.)

---

### 2.10 LEARN — feedback

At the end of an experience Passport should ask for useful feedback, and the ask
is allowed to have personality. The spirit, as actually expressed:

> _"Give me feedback, asshole, so I can make this better for you next time — and
> for other Passport users. Don't be a dick. Share."_

That is not production copy. It is the **register**: feedback should feel like
**participating in making the world and the product better**, not like filling
out a corporate survey.

Good feedback can improve the person's own future Passport, real knowledge about
duration / quality / conditions, recommendations for other people where
appropriate, and Atlas's knowledge where provenance and privacy rules permit.

This closes the loop first written down in August:

> Atlas learns → Passport inspires → a traveler experiences something real →
> memories are created → Passport remembers → Atlas becomes wiser.

**Nothing in the current architecture builds that return path yet.** It is named
so that it is not accidentally designed out of existence by a series of
individually reasonable decisions.

---

## 3. AI is not a tab

**This principle is extremely important.**

Passport is an **AI-heavy product**. If someone fundamentally does not want AI
involved, Passport may simply not be the right product for them. That is an
acceptable answer.

But:

- AI should **not** feel bolted on.
- AI should **not** primarily be a chatbot tab.
- The person should **not** have to think _"now I am using the AI feature."_

**The intelligence is embedded in the experience.** Use deterministic systems
where deterministic systems are right. Use generative reasoning where it
materially improves the experience. Combine both freely.

> **AI should feel so natural and useful that the person does not care that AI
> is involved.**

Where it earns its place: understanding fuzzy intent; interpreting behaviour;
ranking possibilities; composing a realistic day; adapting a plan; explaining
why something fits; understanding a spoken change request; learning preferences;
identifying good detours; contextual recommendations.

**Do not create AI theatre merely to demonstrate that AI exists.**

### Human-first, AI-heavy

Natural language and voice are expected future capabilities:

- _"Love the plan, but my friend is allergic to shellfish."_
- _"We need to be home by 9."_
- _"Skip the museum."_
- _"Find more like that waterfall."_
- _"Lunch ran late. Are we still good for the museum?"_

Traditional controls coexist: drag, tap, swipe, save, dismiss, reorder, filter.
**Do not force every action through a chat conversation.** The best interface
mixes deterministic controls and AI interpretation seamlessly.

---

## 4. Progressive guidance — the Passport helper

Generic Passport should neither force onboarding **nor** leave a new person
alone in a wall of 2,000 entities.

There should eventually be lightweight, progressive intelligence woven into the
interface. **Do not assume this must be a floating chatbot.** Passport itself
can offer the nudge:

> "Want me to make these better for you?"
>
> "I only know your location, the time and the conditions right now. Give me a
> little more to work with."

With lightweight context offered, not demanded:

- I've got four hours
- With my niece
- Feeling adventurous
- Keep driving under an hour

And later, as evidence accumulates:

> "You seem to be leaning outdoors. Want more like this?"
>
> "You've saved six things. Want me to turn them into an afternoon?"

**Mood boards / lightweight preference surfaces** are preserved as a possible
way for a person to hand Passport useful information without answering
questions. Exact implementation is unresolved (§15).

### Constraints are progressive

Do not force _"How much time do you have?"_ before showing anything. Begin with
useful possibilities from whatever context exists, and let the human
progressively add reality.

**But also let someone state constraints immediately when they want to:**

- _"I have one day in Tibet. Fill it."_
- _"I have 30 minutes."_
- _"I have four hours and my niece."_

**Both directions must work.** Unless constraints were provided, the human
decides when they have collected enough.

---

## 5. Signals, inference, and truth are different

Preserve this architectural principle. It is what keeps an AI-heavy product from
becoming probabilistic soup.

```
SIGNALS ARE EVIDENCE.
INFERENCE IS INFERENCE.
CONFIRMED STATE IS STATE.
```

Worked example:

- **Observed:** the person lingered on three waterfall possibilities.
- **Possible inference:** they may be interested in waterfalls.
- **Not permitted without stronger evidence:** "Lorne loves waterfalls."

AI interpretations are probabilistic. Confirmed actions and explicit statements
are a different kind of thing, and the system must keep them distinguishable all
the way down. **The underlying system must not become probabilistic soup simply
because the interface is AI-heavy.**

This is the same discipline Atlas already applies to evidence and provenance.
Passport does not get an exemption because its inputs are softer.

### Product-interaction signals

Passport should eventually understand whether a person appears engaged, bored,
lost, confused, interested, repeatedly backtracking, abandoning results,
repeatedly changing filters, lingering, opening details, saving, dismissing, or
accepting suggestions.

Collecting these can genuinely improve the product. It needs sensible privacy
and consent boundaries (§15). **This doctrine does not authorise building
telemetry** — it records the intent so the idea survives.

---

## 6. Less phone, more life

**This principle should stay prominent.**

> **Passport succeeds when people engage more deeply with their lives — not when
> they spend more time in Passport.**

Passport **loves human interaction.** It should encourage friends, family,
conversation, shared adventure, and real-world activity.

The goal is not app engagement for its own sake. **The intelligence should know
when _not_ to interrupt.** The best Passport interaction may be a single
perfectly timed suggestion after ninety minutes of silence.

Passport should ideally create stories, memories, adventures, laughs, human
interaction, spontaneous discoveries, shared challenges, and conversation.
Technology serves that outcome.

**This should inform future metrics. "Time in app" alone may be actively
misleading as a success measure.**

### Live social and playful interaction

Dream bigger than itinerary reminders. Passport can make the actual experience
more fun while people are already together:

- Skiing: _"Last run challenge. Who gets down fastest?"_
- Hockey: _"Who scores the first goal?"_
- Group: bets, challenges, predictions, friendly competition, contextual
  prompts, shared reactions.

**It must enhance the real human experience, never pull people out of it.**

---

## 7. Time, location and environment are core

These are **top priorities** for generic Passport, not decorative filters.

A list that mixes Kelowna, Vernon, Peachland and Vancouver without contextual
relevance is not useful Discovery. It is a database with a nice font.

Passport should reason about: where I am; how far things are; time of day; day
of week; current date; available time; opening windows; seasonality; weather;
and changing conditions.

**These materially change what is possible.** They are not chips in a filter
bar; they are the difference between a possibility and a fiction.

_Where I am is one remembered place, not a question each experience asks
again (decided 2026-11-10, [ADR 020](architecture/decisions/020-one-place-for-every-experience.md))._

---

## 8. "Search" is probably the wrong mental model

Generic Passport should think in terms of **POSSIBILITIES**, not _search
results_.

Human intent sounds like:

- something fun with the kids this afternoon
- gorgeous waterfall
- easy hike near me
- date night
- somewhere for lunch
- something weird
- worth the drive
- I've got four hours
- feeling adventurous

Current taxonomy — Places, Food & business, Things to do, Events, Experiences —
may reflect **Atlas's data structure more than human intent**.

**This doctrine does not delete that taxonomy.** It records the product concern:

> **Discovery should be organised around humans, not around the ontology.**

---

## 9. The board / saved loop

The board is potentially central, and is currently treated too much like
bookmarks.

The real loop should become:

```
DISCOVER → WANT → ORGANIZE → DO → REMEMBER
```

**Saving must lead somewhere.** A person's collection is raw material for a real
day, weekend, or season — not persistence for its own sake. See §2.6.

### Saved leads to adventures (decided 2026-10-21)

From the owner's _Complete Saved & Adventures_ brief, recorded in
[ADR 010](architecture/decisions/010-saved-leads-to-adventures.md):

- **Saved is where planning starts.** A person chooses saved things and
  either makes a day out of them in Go Have a Day or adds them to an
  **adventure** — a day, a weekend or a longer trip — as ideas.
- **Go Have a Day plans each day of an adventure**: seeded with its ideas,
  refined in words or by hand, and saved back. A thing a new day leaves out
  goes back to the ideas; it is never deleted.
- **An adventure is shared** with its own invite links, and a planned day is
  shareable with anyone as its printed page.
- Choosing something for an adventure does not change what it is on Saved;
  the Want / Plan / Lived vocabulary (§15.14) stays open.

### Adventures start full, and are shaped where they live (decided 2026-10-23)

From the owner's _Make Adventures Extraordinary_ brief, recorded in
[ADR 012](architecture/decisions/012-adventures-start-full.md), with the
agreed experience in
[`product/adventures/EXPERIENCE.md`](product/adventures/EXPERIENCE.md):

- **The journey is DISCOVER → SAVE → DREAM → BUILD → GO → REMEMBER → DO IT
  AGAIN** — this doctrine's loop (§2), said the way a person would.
- **Saved is the home of someone's possibilities**: their next adventure
  first, then their adventures, then the places they saved. _Create an
  adventure_ is the largest action on it.
- **Never a blank adventure.** Creating one asks where, when, who, what kind
  of day and anything important, and sketches every day from real Atlas
  places with the Day Builder's own engine — still one planner. Manual stays
  possible. What Passport sketched is a suggestion until someone keeps it.
- **An adventure is changed in words where it lives** (_"make Saturday more
  adventurous"_), with a preview before anything is written and an Undo
  after. Kept stops never move. Not a chatbot (§3).
- **On the day it leads with what's next**, quietly (§2.7, §6). **It has a
  printable guide** on the Fishing With Emi skeleton, and **Do it again**.

### The Day Builder is on the bar (decided 2026-11-06; the bar itself superseded 2026-11-08, below)

From the owner's _P0: Restore the product experience_ brief (mission 623),
answering the nav half of roadmap D-1:

- **Build a day** is a section of the bar, straight after Saved, and opens the
  Day Builder (`/go`). The loop on the bar reads Discover · Places · Saved ·
  Build a day, with Experiences and Labs beside it. Saved also offers **Or
  build one day** next to _Create an adventure_.
- **On a phone the bar is two rows, not a scroll**, so Experiences, Labs and
  Sign in are in view. Labs stays discreet; it is where the pretend
  fixtures live, and the real Experiences stay under Experiences.
- This answers where the Day Builder is _reached_. It does not answer whether
  `/go` is the home page, nor the Want / Plan / Lived vocabulary (§15.14).

### Five Experiences on the menu, the rest in Labs (decided 2026-11-17)

From the owner's _P1: Experience audit + Labs navigation_ brief (mission 863),
audit in [`release/GHAD-EXPERIENCES-AUDIT-2026-11-17.md`](release/GHAD-EXPERIENCES-AUDIT-2026-11-17.md):

- **The Experiences menu is Christmas · Hockey Night · Snow Day · Sesh Wars ·
  Date Night, then one Labs entry.** Conference, October and Badminton Game
  Night moved into Labs; their routes did not change.
- **Labs lists each with a name, description, preview, an honest status**
  (Experimental, Coming Soon, In Development, Archived) **and Open Experience.**
  Statuses come from `LAB_EXPERIENCES` in `src/lib/experiences.ts`.
- This supersedes the line above that October "belongs to iamoctober.com, not
  Labs". It does not answer §10 (what an Experience is).

### Seasonal experiences are archived, never deleted (decided 2026-11-17)

From the owner's _Seasonal Archive_ addendum (mission 864):

- **A seasonal experience is never deleted because its season ended.** It moves
  to the **Seasonal Archive** in Labs, keeps every route and its content, stays
  public, and is labelled **Out of Season**. Visitors can still explore it.
- **Bringing one back is deliberate**: dates, content and functionality are
  confirmed current first. Nothing reactivates by a date check alone
  (`SEASONAL_ARCHIVE` in `src/lib/experiences.ts`). October is the first entry.
- Readiness of the five menu experiences:
  [`release/MVP-READINESS-2026-11-17.md`](release/MVP-READINESS-2026-11-17.md).
  This answers no question in §15.

### People's Pulse is a Labs experiment, outside the day loop (2026-11-18)

From the owner's _P0 — BUILD PEOPLE'S PULSE_ brief (mission 906), recorded in
[`product/pulse/PEOPLES-PULSE.md`](product/pulse/PEOPLES-PULSE.md):
**People's Pulse** (`/labs/pulse`, _What do people really think?_, Powered by
ELK) lets anyone ask a question, share it, and compare their circle with
everyone, without an account. It lives in Labs as **Experimental**, with its
own small store (ADR 021, proposed).

- **Named conflict, not resolved:** §1 says Passport exists to help people
  have real days; a public-opinion tool is not part of that loop. The brief
  placed it in Passport → Labs on purpose ("Do not create a new standalone
  application"). Whether it stays in Passport, becomes its own ELK product, or
  is a Labs experiment only, is the owner's call.
- It is a **serious** tool: the §16 register does not apply to its copy, and
  it says plainly that voluntary responses are not a representative survey.
- This answers no question in §15.

**Quick Ideas (2026-11-18, mission 908,
[`product/pulse/QUICK-IDEAS.md`](product/pulse/QUICK-IDEAS.md), ADR 022
proposed):** `/labs/pulse` now opens on _What do you want to know?_ and the
same engine offers Should I Do It?, Settle This, Is This Normal? and Rank
These as kinds of Pulse, plus templates. Two conflicts named, not resolved:
aggregate usage counts exist for these Labs experiments although §5 does not
authorise telemetry (this does not extend to Passport); and the brief's
"Labs homepage" lives at `/labs/pulse`, leaving `/labs` the catalogue
decided above. The §1 conflict above is unchanged.

**Pulse Check (2026-11-18, mission 928,
[`product/pulse/PULSE-CHECK.md`](product/pulse/PULSE-CHECK.md), ADR 023
proposed):** someone brings a public claim they saw (a link, screenshot or
headline), reads what the sources say through People's Pulse, publishes a
check at `/check/<slug>` and shares it back into the original conversation.
The poll is a Pulse of kind `check`. Evidence is only pages the server read,
quoted word for word; the assessment is the asker's, needs a source of its
own kind, and is always labelled not independently verified; votes never
change it. No AI, no automatic search. Conflicts named, not resolved: `/check`
is a public route outside `/labs` at the brief's request; aggregate visit and
share counts extend the §5 note above, still not Passport telemetry; the
brief's "VERIFIED EVIDENCE" heading is said as "Evidence … not independently
verified". The §1 conflict is unchanged.

### Say It: discovery by voice, words or taps, in Labs (2026-11-28)

From the owner's _PASSPORT LAB — CREATIVE CONVERSATIONAL DISCOVERY_ brief
(mission 1183), recorded in [`product/say-it/README.md`](product/say-it/README.md),
with the shared engine **proposed** in
[ADR 027](architecture/decisions/027-one-conversation-engine-for-every-experience.md):
`/labs/talk` (Labs → **Say It**, Experimental) lets a person speak, type or tap
their way to real places, keep talking to refine them ("the second one",
"save that", "something closer", "dinner first"), save, compare, get
directions and build a timed evening. It is §3's _human-first, AI-heavy_ in
one page — not a chatbot: replies are a sentence, and the screen (cards,
map, plan) is the answer.

- **One action set for every way in.** Words and taps become the same
  validated actions (SEARCH · FILTER · SAVE · REMOVE · COMPARE · EXPLORE ·
  BUILD PLAN · MODIFY PLAN · GET DIRECTIONS). Any experience may adopt the
  engine; none has yet.
- **AI reads; Atlas decides** (ADR 005) still holds: the words are read
  deterministically, a configured model may only choose among the actions
  and the cards on screen, every place is an Atlas record and every plan is
  the Day Builder's.
- **Voice is the phone's own** (browser speech recognition and speech
  output); server transcription is a keyed fallback.
- **Named, not resolved:** the brief asks for immersive photography and
  video; immersive, cinematic media is Inspiration (§13, fenced). The Lab
  uses Atlas's own photographs as Discovery does and shows no video. This
  answers no question in §15.
- **Corrected after real use (mission 1202, 2026-11-29;
  [`product/say-it/CONVERSATION.md`](product/say-it/CONVERSATION.md),
  [ADR 028](architecture/decisions/028-a-conversation-decides-atlas-answers.md)
  proposed).** It had behaved like search with a microphone, cut people off,
  and offered a five-year-old a jazz club. A conversation now _decides_ — wait,
  ask, answer, search, act — remembers who it is for, never sends a pause, and
  is held to Atlas: a child's age goes to Atlas and only places a child can
  plainly go are offered; a model may write the sentence but not name a place
  or state a price, hour or distance Atlas did not. Still Labs; no other
  Experience uses it. Realtime speech-to-speech was evaluated and not adopted.
  Answers no question in §15.

### The adventure comes alive (2026-11-07)

From the owner's _Make the adventure come alive_ brief, recorded in
[`product/adventures/ALIVE.md`](product/adventures/ALIVE.md): before the day an
adventure counts down and shows what to look forward to; on the day **Start
your day** turns it into a companion (now, next, directions, adjust, keep the
moment); afterwards a **recap** tells what was done, skipped and loved and
leads to another adventure. A person's memories stay on their phone unless
they share one with the group (ADR 014). This does not answer §15.14, §15.10
or §15.13.

### The experience overhaul: four parts, a Pocket, My Stuff (decided 2026-11-08)

From the owner's _Go Have a Day — the experience overhaul_ brief (mission
642), recorded in [`product/go-have-a-day/OVERHAUL.md`](product/go-have-a-day/OVERHAUL.md).
The journey is **DISCOVER → SAVE IDEAS → BUILD AN ADVENTURE → GO HAVE A DAY →
REMEMBER IT → DO IT AGAIN** — §2's loop again, in the owner's words.

- **The bar is Discover · My Stuff · Build a Day · Experiences.** This
  replaces the 2026-11-06 bar above: Places and Labs leave it (their routes
  stay; Atlas still supplies places), and Saved is renamed My Stuff. Date
  Night joins the Experiences menu.
- **No board beside Discovery.** Results take the full width. Saving is
  immediate, said in one line with an Undo, and lands in the **Adventure
  Pocket**: a small corner button (a panel on a wide screen, a bottom sheet
  on a phone) to remove, reorder, open, and make a day or a weekend.
- **My Stuff is the permanent home: Ideas, Collections, Adventures,
  Memories.** Saving never needs a collection; a collection is an optional
  group made later, and an idea in one is still an idea. The Pocket and My
  Stuff read the same Atlas boards — Ideas is every board the person owns —
  so there is no second source of truth and nothing was migrated. The next
  adventure still leads the page (ADR 012).
- **A day made from the Pocket can be saved as an adventure**, so it can
  start, be lived and be remembered; "make it a weekend" carries the day's
  stops into a new adventure rather than starting over.
- **Go Have a Day has a voice**: Canadian, friendly, slightly cheeky, never
  corporate, and always the plain fact first (`src/lib/voice.ts`).
- **Featured hosts are a list, ELK Lark the first entry** (Gold Bank
  GB-2026-10-11-030: no special case). A featured card says who hosts and
  what they do, says why it is there (ours, or _Sponsored_), and states no
  dates, prices or availability.

This does not answer §15.14 (Want / Plan / Lived vocabulary): "Memories" is
a place in My Stuff, not a state name, and a finished day is a mark on the
phone that lived it.

### Chosen places make the day, wherever they are (decided 2026-11-10)

From the owner's _P0 — Finish the real user experience_ brief, recorded in
[ADR 016](architecture/decisions/016-a-day-from-chosen-places-starts-where-they-are.md):

- **A day made from chosen places is built around them, all of them.** If they
  are around one town the day starts there — said, never asked, changeable in
  words. If they are in different parts of the province the Day Builder says
  so and offers a day around each, or a weekend with a day for each; it does
  not build one day across them, and it does not drop or swap any.
- **When what was chosen does not fit the hours, the day says so first**
  and keeps every chosen stop.
- **Discovery places a subject by its stated coordinates** when Atlas states
  no area, so a page about the Okanagan does not lead with Vancouver. Silence
  still removes nothing.
- **Print, copy and the offline guide are secondary** to keeping the day and
  saving it as an adventure; they stay one tap away.

This narrows ADR 003 (§15.5 for building a day) and does not answer §15.14.

---

## 10. Experiences — an explicit open architectural question

Passport powers specialised Experiences: **I Am October**, **Christmas**,
**Skiing**, **Hockey**.

**The central unresolved question:**

> Are Experiences primarily
> **(a)** Passport + theme + a filtered/tagged corpus,
> or
> **(b)** distinct product compositions built on shared Passport capabilities?

**This has not been decided.** Do not encode the current October implementation
as the answer.

**What October is evidence of:** that Passport capabilities + seasonal knowledge

- strong theming + temporal composition can produce a genuinely good product.

**What October is not:** the Experience Contract.

### Skiing is the deliberate stress case

A good Skiing experience may have a completely different **primary loop** from
October:

```
Where should I ski today? → conditions → drive → mountain → lifts/runs
   → live day → adapt
```

rather than October's:

```
Here is October → also tonight → while it lasts
```

Christmas and Hockey may compose Passport's capabilities differently again.
Resolving this is real product and architecture work, not a naming exercise.

### Shared capability is not shared UI

Experiences may share: identity/auth, Atlas knowledge, Discovery, Places,
Events, Activities, media, saved/wanted state, planning, history, boards,
reactions, personalisation, recommendations, live/adaptive execution.

They do **not** necessarily share page composition.

> **Do not confuse shared capability with shared UI.**

### Generic Passport is a product, not infrastructure

**Generic Passport must be a coherent, useful product in its own right.** It
must not exist merely as plumbing for October.

Equally, Experiences should **not** be treated as another tab beside List / Map
/ AI / Inspiration unless product reasoning later proves that is correct.
**October is probably not simply another "view mode."**

### How a person finds them (decided 2026-10-15)

The architecture question above stays open. The narrower question of
_reachability_ is settled: **Passport is the platform. Go Have a Day is its
flagship discovery experience. Conference, Hockey Night and October are
specialised experiences powered by Passport.** They are real products and must
not be hidden, so the Go Have a Day bar carries one **Experiences** item that
opens to the three — grouped under one word, deliberately not three peer tabs
beside Discover, Places and Saved, so they can be found without competing with
Discovery's purpose. Each link opens the existing route (`/conferences`,
`/hockey`, `/october`) and each experience keeps its own access rules; the bar
grants nothing.

_Hockey Night opened its front door 2026-11-01_ (owner brief "Hockey Night —
finish the experience", recorded in
`docs/product/hockey/FINISH-THE-EXPERIENCE.md`): `/hockey` is public when
signed out — what the thing is and one button — and a signed-in person can
start a night on any of the league's games, in any arena, not only a Canucks
home game. Every night is still invitation-only; the public page says nothing
about any of them. This settles reachability for Hockey; it does not answer
§15.1 (theme or composition) or §15.12 (how group experiences work).

_The front door became a hockey site 2026-11-01_ (owner brief "Mission 486 —
Hockey website", recorded in `docs/product/hockey/WEBSITE.md`): `/hockey` is
a public NHL site for everybody — the league's scores, schedule, standings,
teams and statistics, read live and never invented — with Hockey Night built
in as the thing to do next ("Make a night of it" on any game not yet
started). A person's own nights moved to `/hockey/my-nights`. The Calgary
Flames are featured as a stated editorial preference; league coverage stays
neutral. Nights are still invitation-only and nothing about any of them is
public. Whether the league's public data may be shown this way is an owner
decision recorded there (§3), not settled by this paragraph; nor does it
answer §15.1 or §15.12.

_Christmas joined the menu 2026-11-01_ (release "Ship Hockey and
Christmas"; `docs/product/christmas/README.md`): the Experiences item now
opens to four — Conference, Hockey Night, October, Christmas — each still
opening its own route (`/christmas`) under its own access rules.

_Christmas gained a community lights map 2026-11-10_ (owner brief "Pin the
Magic"; `docs/product/christmas/PIN-THE-MAGIC.md`): families pin displays, a
reviewer publishes them, and a private home is shown only with its owner's
okay or a public listing — and comes down at once on its owner's word. A
pin last confirmed in an earlier season is shown as not yet confirmed and
kept off tours. One composition; it answers no open question below.

_The lights map became map-first 2026-11-14_ (owner brief "Christmas Lights
Map 2.0"; `docs/product/christmas/LIGHTS-MAP-2.md`): the map draws light
displays only (markets, shows and Santa are listed beside it), families rate
displays 1–5 stars, a lights tour is built from three questions and lived a
stop at a time with the phone's own map app doing the driving, and adding
lights is three steps. A neighbour's suggestion of a home stays private
until the homeowner says yes; a reviewer still looks at every pin.

_Christmas plans from a sentence 2026-11-14_ (owner brief "Christmas
Experience 2.0"; `docs/product/christmas/PLANNER.md`): `/christmas` opens on
_What would you love to do?_ and every part somebody names (dinner, the
lights, a movie…) becomes a stop that is a real place for that part or is
shown unresolved with the reason — never filled with something else. The
only question asked is the day, when none was said. One composition; it
answers no open question below.

_Christmas opens on six ways 2026-11-17_ (owner brief "P0 — the
experience-first rebuild"; `docs/product/christmas/EXPERIENCE-FIRST.md`):
`/christmas` asks _what kind of Christmas?_ before anything else, with six
ways (Lights, Date, Family, Friends, Cozy, Events & Markets). Each opens a
short page with optional taps and a few things to do, not a directory. This
supersedes the paragraph above on what `/christmas` opens on; the sentence
box stays beside the ways. **An experience need not be a listing**: Passport
may suggest things to do at home or anywhere, provided each says it is an
idea and names no venue, time, price or availability. Real events and
places stay Atlas's. One composition; it answers no open question below.

_Christmas was made safe to open to the public 2026-11-21_ (owner brief
"Christmas public launch QA repair"; `docs/product/christmas/QA-REPAIR.md`):
where and how far are a rule, not a hint — 15, 30, 60 or 100 km, thirty by
default, and nothing is "near you" that is not placed inside the radius; a
date is said to be on now, upcoming, dated for an earlier year or unconfirmed,
and an earlier year is never shown as this one; Christmas has its own bar
(Discover · Lights Map · My Christmas List · Plan My Route) and one deliberate
way back to Go Have a Day; and a person's own list and plans live on one
private page. It narrows §12's "silence still removes nothing" for Christmas
only (a find placed outside the radius is set aside and counted; one with no
place waits, labelled, and is never called near) — still the owner's call.
One composition; it answers no open question below.

_The lights map opened to the community 2026-11-22_ (owner brief "P0 —
Christmas Lights Map: community launch", OWNER DECISION — FINAL;
`docs/product/christmas/COMMUNITY-LAUNCH.md`): anyone may submit a display
with a photo and a place, with no account; every submission waits for the
administrator; nothing is public before approval; no homeowner submission,
door-to-door permission or ownership verification is required. A household
can request removal on any listing without an account, and the listing is
hidden at once. **This supersedes the 2026-11-10 paragraph above** (a private
home shown only with its owner's okay); the owner decided it, so it is
recorded here rather than left as a conflict. Photos showing identifiable
people, licence plates or private activity are rejected by the administrator;
there is no automatic image check. One composition; it answers no open
question below.

_Christmas discovery became WHERE | WHEN | HOW FAR 2026-11-22_ (owner brief
"P0 — Christmas discovery UX repair", owner approval granted;
`docs/product/christmas/DISCOVERY-UX-REPAIR.md`): Discover is three controls
and results — no questionnaire; who, how many and budget belong to Plan My
Route. How far is 2, 5, 10, 20, 30 or 50 km, thirty by default, remembered
on the browser, and always straight-line: driving time is not offered until
routing from one place to every listing exists. When is Tonight, Tomorrow,
This weekend, Any date or chosen days, always shown, one tap to clear; a
dated search offers as its answer only what is confirmed for those days, and
_tonight_ offers nothing else at all. One category at a time, more only by an
explicit choice. Results are _Closest to you_, _Popular nearby_ (only where
people's ratings exist) and _Worth the drive_ (named Christmas outings with
confirmed dates beyond the radius), each said to be what it is. A listing
with no confirmed place is no longer shown by default; it is counted and kept
on its own shelf for whoever asks — this supersedes the paragraph above on
unplaced finds for Christmas only. A distance measured to a town centre is
not counted as within a radius under 10 km. One composition; it answers no
open question below.

_Christmas reads the holidays, and Silver Star is a place 2026-11-23_ (owner
brief M1046 "P0 — Christmas event discovery integration";
`docs/product/christmas/EVENTS-M1046.md`): an event whose own start falls
between November and Epiphany is a Christmas find when its name or Atlas's
type says _holiday(s)_ or _New Year's Eve_, or its description says _the
holiday season_, _the holidays_ and the like — "Stars on Ice Holiday Tour",
"12 Days of Holidays", a holiday rail jam. Silver Star village is a town
Passport measures from, everywhere the shared place is chosen. A card adds
the description, the organiser's stated location where Atlas has no venue,
Directions where there is somewhere to go, and _Details & source_. The
unplaced rule above is unchanged: an event Atlas has not placed is still not
called near. Fallback imagery stays the text card (decided 2026-11-13, "never
an unrelated stock photo"). One composition; it answers no open question
below.

_Christmas became the holiday season, with an Advent calendar 2026-11-23_
(owner brief M1053 "P0 — Holiday Season 2026 + Advent Adventure";
`docs/product/christmas/HOLIDAY-SEASON-ADVENT.md`): Christmas runs to
January 3. New Year's Eve is a category of its own (New Year's Eve and Day
events held in the season, never a Lunar new year), said first after All,
and _New Year's Eve_ and _New Year's Day_ sit beside Tonight, Tomorrow and
This weekend under When until the day has gone. Fireworks and Boxing Day
are winter festivals. An event whose own stated end has passed today is
never offered as on or upcoming, on any search. Big White is its own place
on the lights map as well as in Discover. **Advent Adventure**
(`/christmas/advent`) is 25 doors, December 1–25, then a New Year's
adventure a day to January 3; a door opens only on its day, and behind it
is a real Atlas event only on a day Christmas Discovery would offer it as
confirmed and placed within the family's distance — otherwise one of
Passport's ideas, said to be an idea. Who, ages, distance (15/30/60 km),
budget, indoors/outdoors and interests are optional taps kept in a cookie;
what was opened, swapped and done stays on the browser; no account. One
composition; it answers no open question below.

_Advent Preview Mode 2026-11-23_ (owner brief M1074, temporary and
owner-authorised): until midnight Pacific on December 1, 2026 every Advent
door opens so the calendar can be tried; it ends itself, and the rule above
(a door opens only on its day) applies again from then
(`HOLIDAY-SEASON-ADVENT.md`). It answers no open question below.

_Christmas names the season's best, and has movies 2026-11-24_ (owner brief
M1064 "P0 — Make GoHaveADay Christmas exceptional";
`docs/product/christmas/EXCEPTIONAL-M1064.md`): the front page counts, for
the chosen town and radius, the big kinds — lights, Santa, markets, live
shows, festivals and the Holiday Train, winter fun, free — from what
Discovery already places there, and says _none listed_ rather than hiding a
kind. A holiday or Christmas train is a winter festival. **Christmas movies**
(`/christmas/movies`) is a hand-made list of well-known films shelved as
family, comedies, romance, classics and animated, with a Movie Night that
asks who is watching and offers three; it names no streaming service, since
Passport has no Canadian availability feed, and a night out goes to the
planner's cinema stop. Things added to My Christmas List on a phone are named
there and can be removed. One composition; it answers no open question below.

_Christmas opens by the fire 2026-11-25_ (owner brief M1127 "GoHaveADay
Christmas — Stay Awhile"; `docs/product/christmas/STAY-AWHILE.md`): the
first screen of `/christmas` asks nothing. It is a room at night — snow, the
Star of Bethlehem, a drawn fire in a hearth beside a lit tree — with _Your
Christmas Starts Here_, one verse at a time (our own welcome, then a line of
a public-domain carol, named), and the countdown. Its only controls are the
fire's sound, off until asked, and a pause. Advent, New Year's Eve, the three
ways in, the place and the distance are unchanged, in the band directly
below. Emotion first, discovery second, decisions third. This narrows the
2026-11-17 paragraph above: the six ways are still the page's first question,
asked after the hero rather than in it. It is an Experience's presentation,
not the fenced Inspiration product (§13): it personalises and recommends
nothing. One composition; it answers no open question below.

_Christmas is one page 2026-11-26_ (owner brief M1128 "GoHaveADay
Christmas — One Beautiful Experience", stated as a product decision;
`docs/product/christmas/ONE-EXPERIENCE-M1128.md`, ADR 026 proposed):
**Christmas Home and Discover are the same experience.** `/christmas` reads
welcome (the fire, unchanged) → six ways as photographs → discovery → an
optional plan, and `/christmas/discover` redirects to it with its query, so
no shared link breaks. Where, when and how far are one control, said once;
the browsing date is a preference and never the date of a saved plan.
Categories are **several at a time, OR between them**, each offered only
with something in it for this place, these days and this distance, said with
how many; a category with none is said apart with the next day it is
confirmed, never offered as a choice. When nothing matches, the page
suggests — the next confirmed days, other things that day, the same thing a
little further — and moves neither date nor distance itself. The order is a
host's, not nearest-first: confirmed, then a named Christmas outing of a big
kind, then soon, then pictured, then nearer. Seasonal places whose days are
not listed sit on their own shelf, apart from confirmed events. How the list
was made (the radius and how it is measured, what was set aside) is one tap
away, not on every card; cards say _On now_ / _Upcoming_ rather than
"dates confirmed". The bar is **Home · Lights Map · Advent · My Christmas**,
on screen throughout; planning is reached from My Christmas and from the
experiences. New Year's Eve is part of the season: in view when the days
asked touch it, from Boxing Day, or when asked for by name — no banner on
every screen. **This supersedes**, for Christmas: the 2026-11-22 paragraph's
"one category at a time" and the 2026-11-21 bar (Discover · Lights Map · My
Christmas List · Plan My Route); 2026-11-23's New Year's Eve "said first
after All"; 2026-11-24's season's-best tiles (the chips now count each kind,
and a kind with none is said); and 2026-11-25's band of pills and three ways
in below the hero (Advent is on the bar; the place and distance are the one
control). **Inspirational photographs** (openly licensed, credited, said to
be inspiration) may illustrate the six _ways_ — never a find, a place or an
event, which keep their own picture or none, as decided 2026-11-13. The
owner ordered both; it is recorded here rather than left as a conflict. One
composition; it answers no open question below.

_Christmas is one discovery experience 2026-11-27_ (owner brief M1154 "P0 —
Christmas: one unified discovery experience", owner-approved design
direction; `docs/product/christmas/ONE-DISCOVERY-M1154.md`): `/christmas`
answers _what is happening around me this Christmas?_ in one order —
**Christmas around {town}** (a compact header with where, when and how far;
no full-screen hero) → **Happening today** (the day's headline event large
with its own photograph, then what else is on today, featured and Atlas's)
→ **Don't miss this Christmas** (the Bethlehem Star's own showcase, then the
season's other big local dates) → **Coming up** (tomorrow, this weekend, the
next fortnight) → **What are you in the mood for?** (the six ways, smaller,
each setting Explore's categories; a night in, with nothing to filter, opens
its page, and every way's own page stays one link away) → **Explore
Christmas** (the listings and filters of 2026-11-26, show more on demand) →
**Christmas lights** (the map, ready-made drives, locals' displays) → **Make
Christmas your own** (Surprise me, a plan from a sentence). No card is said
twice: featured events leave the feed, and what Coming up shows leaves
Explore's unfiltered list. The bar is **Discover · Advent · Lights Map · My
Christmas**. **This supersedes**, for Christmas: 2026-11-25's first screen by
the fire (the hero is retired from the page; its components remain), and
from 2026-11-26 the order (welcome → ways → discovery → plan) and the bar's
"Home". One composition; it answers no open question below.

_Coming up has one card shape 2026-11-28_ (owner brief "P0 — Coming up visual
consistency"): tomorrow, this weekend and each "in the next two weeks" row
are the same card, four across on a desktop, swipeable on a phone. Every card
keeps the same 16:9 picture frame whether or not Atlas has a photograph; a
frame with no photograph is a plain panel, never a stock image (§12, 2026-11-13).
Save, Directions and View event are unchanged. This narrows nothing else on
this page and answers no open question below.

_Christmas discovery is one row standard and one filter state 2026-11-28_
(owner brief M1175 "Christmas Discovery — Layout, Flow and Usability Polish";
`docs/product/christmas/LAYOUT-FLOW-M1175.md`): every event card on
`/christmas` is the one standard card — a 16:9 frame, Save, Directions and
View event on one line — laid out three across the content width on a
desktop, two on a tablet, and one with the edge of the next on a phone. Today,
tomorrow, this weekend, the next two weeks, more around you, seasonal
favourites and further afield are rows that scroll sideways (never the page),
with arrows when there is more and "View all" opening the complete list as the
same three-column grid; a last card is never stretched. Where, when, how far,
the categories and ages, free, time are all at the top, and the categories
are one state in the page's address that every listing section reads, said in
a bar while scrolling; featured events are the host's and are not filtered.
A mood tile sets that state in place. A time nobody stated is said to be
unknown ("Time not listed"), "On now" waits for a stated start, a run of dates
Atlas only inferred says to check the date for this venue, and summer-only
words or a spring photograph stay off a Christmas card. **This supersedes**
the paragraph above's "four across on a desktop". One composition; it answers
no open question below.

_Christmas says only what it has evidence for 2026-11-29_ (owner brief M1179
"Christmas — Desktop Review Final Polish";
`docs/product/christmas/FINAL-POLISH-M1179.md`): **"On now" means a single
dated occurrence whose own stated hours cover this moment** — a run of days is
_Ongoing_, a day with no stated hours is _Today_, and a start still to come is
_Later today_. Confirmed events and seasonal activities are different things
and are shown apart, on a dated look as on an undated one; a listing that
confirms no particular day is never offered as on for one, and is only ever
under **More winter adventures** (a row, saying it is seasonal) — "Might be on
tomorrow" is retired. A row's cards are in its "View all". "Make an evening of
it" has no hour after which dinner counts: any restaurant not shut that day is
offered, those with published hours first, the rest saying "hours not listed",
one card per restaurant, with **View all restaurants**. The disconnected
"Warm up before or after" shelf is gone: optional refreshment stops live
inside the lights tours, near the route and respecting stated hours, where a
family adds, removes or swaps them. A featured event carries Save, View event
(its own Christmas page), Directions, and its organiser's site labelled
"Official website". Answers no open question below; builds nothing in §13/§14
(no Christmas voice engine — that is a shared Labs capability).

_Snow Day joined the menu 2026-11-02_ (release "Powder Day — integrate,
verify, release"; `docs/product/snow/SHARING.md`): five — Conference, Hockey
Night, October, Christmas, Snow Day. `/snow` is public; a one-phone day needs
no account; a shared day is an invitation-only adventure of kind `snow-day`.
This settles reachability for Snow; it does not answer §15.12.

_Sesh Wars joined Snow 2026-11-10_ (owner brief "SESH WARS — BRING THE
MOUNTAIN TO LIFE"; `docs/product/snow/SESH-WARS.md`, ADR 019 proposed):
`/snow/sesh-wars` is reached from Snow's front door, a park competition in
which riders post clips on resort-listed features, answer each other with
head-to-head challenges, and the mountain votes champions in. Its fictional
activity lives only in `/snow/sesh-wars/demo`, on the visitor's own phone,
never beside real riders.

_Sesh Wars grew to the whole mountain 2026-12-23_ (owner brief "SESH WARS: THE
WHOLE MOUNTAIN", mission 2266; `docs/product/snow/SESH-WARS-WHOLE-MOUNTAIN.md`):
a crew competition, in a Snow Day's own Sesh Wars tab, for everyone on the
hill, skiing or not: photos, a funny clip, exploring, outfits, trivia, bingo,
mystery landmarks, après and the crew's own challenges, scored by the crew's
votes and a daily table, with a shared recap. It times and ranks no speed; a
timed run belongs to a sanctioned, resort-run course and is not built. Whether
this is an "elaborate social game" (§14) is still the owner's open call
(`SESH-WARS.md` §9.1); this records what was built, it does not answer it.

_Sesh Wars became seven Wars 2026-12-23_ (mission 2267): Park, Race, Style,
Crew, Mountain, Rookie and Après Wars over the same crew tab, with skill
divisions, derived trophies and personal records. Speed is still never timed
by the product: Race Wars takes only the official time from a resort-run
course, ranked within a skill division. Public cross-crew leaderboards are not
built and wait for the owner (`SESH-WARS-WHOLE-MOUNTAIN.md` addendum).

_Sesh Wars grew local competitions 2026-12-23_ (owner brief "SESH WARS: LOCAL
COMPETITION PLATFORM", mission 2268; `docs/product/snow/COMPETITIONS.md`,
[ADR 031](architecture/decisions/031-local-competitions-one-reducer-two-tiers.md)
proposed): `/snow/sesh-wars/competitions` is where resorts, ski shops, clubs
and independent organizers run real events — registration, beginner /
intermediate / expert divisions, ski and snowboard, individual and team,
judging and a crowd vote, official timing, photos and clips, live
leaderboards, sponsors and prizes, season standings, a calendar and awards.
Private crew challenges and Park Wars are untouched. Two lines are code, not
copy: **nothing real is announced until its organizer approves it** (and the
resort's permission, safety and a waiver are on record), and **Passport takes
no payment** (a paid event says how to pay the organizer, who records it).
SilverStar's rail jam and club slalom are _proposals_, labelled, with
fictional riders in a device-only sandbox. **This reconciles, and does not
overturn,** M2266's "speed is never timed": a timed event needs a named
timekeeper on a designated, resort-run course, and only the timekeeper's
official numbers are imported; there is still no clock in Passport. Under-13s
never show pictures; under-18s show a first name only. **Named, not resolved:**
§14 "elaborate social games" (is an organizer-run event platform §6 or §14?);
cross-crew public leaderboards (an event's board is public once announced; an
always-on mountain-wide board is still not built); payments and organizer
accounts, which are the owner's. Events live on the organizer's device until
a shared tier is approved. It answers no question in §15.

_Sesh Wars grew event management 2026-12-23_ (mission 2270;
`docs/product/snow/EVENT-MANAGEMENT.md`): the SilverStar Rail Jam pilot became an
organizer's working tool: public event page, age and skill divisions, capacity
and waitlist, organizer-approved waivers with guardian consent for minors, fee
and refund _records_, prepared reminders, volunteers and judges, gated digital
check-in, a dashboard of what needs attention, sponsor pipeline, post-event
report, feedback, and repeat / season creation. Lines that are code: **the
organizer approves before anything is public; Passport takes no money and sends
no message; a freed place is offered by the organizer.** Still on the organizer's
device; accounts, payments, processors and minors' data retention are the
owner's and PROTECTED. Names no open question in §15 as resolved; §14 "elaborate
social games" versus an organizer tool stays open.

_The Rail Jam pilot became demo-ready 2026-12-23_ (mission 2283;
`docs/product/snow/RAIL-JAM-PILOT.md` "Coordinator walk-through"): one guided
path on a phone through the labelled sample event "SilverStar Rail Jam — demo",
reset in one tap, from opening registration to published, printed and exported
results, with `/rail-jam/about` saying plainly what one device can and can't
do. `/rail-jam` is the coordinator's entry point and the competitions platform
links to it — a reversible HYPOTHESIS; the two event models are not merged.
Nothing in §14 or §15 is resolved by it.

_SilverStar is Snow's flagship mountain 2026-11-28_ (owner brief "SESH WARS — SILVERSTAR SHOWCASE", mission 1188;
`docs/product/snow/SILVERSTAR.md`): `/snow/silverstar` is the front door for the
mountain a crew most likely skis. It starts a snow day there, quotes the
resort's own published season with its date and never shows it as live,
lists what Atlas holds around the mountain in Atlas's own words (the gaps
said, not filled), names the local favourite on Main Street, takes a crew to
Sesh Wars at SilverStar and to Christmas in Silver Star village. One
composition; it answers no open question below, and Sesh Wars' open questions
in `docs/product/snow/SESH-WARS.md` §9 are unchanged.

_SilverStar's village guide 2026-11-29_ (mission 1255, `docs/product/silverstar/DESTINATION.md`):
`/snow/silverstar/explore` is SHAPE for a destination, not a mountain. It reads
what Atlas holds inside the village (restaurants and pubs, activities, dated
events, places to stay), lets a visitor filter by day, time, who is coming,
indoors or out, budget and kind of thing, and build a timed day by hand, arrive
to last stop. Every filter answers match, fail or _Atlas doesn't say_, and the
last is shown, never read as a yes; a time is labelled published, Atlas's visit
length or Passport's estimate. Passport keeps no village database. The day is a
plan on the visitor's phone and in a link; it is **not yet** an Adventure on the
shared core, and whether it should become one is left open (see the guide's open
question), not decided here.

_SilverStar's front page is the mountain's 2026-12-15_ (owner brief "P1 — Operation
SilverStar: flagship product experience", mission 1891;
`docs/product/silverstar/FRONT-PAGE-M1891.md`): _First chair. Last call.
Everything in between._ `/snow/silverstar` opens on a photograph of the mountain
and the snow in one line (Atlas's reading, with its age), then the **moment** —
Passport's reading of the resort's clock, never of the lifts — decides what
leads: the snow in the morning, the hill by day, après from three, tonight after
six. What's on, where to eat and après, and the village's hidden corners are the
village guide's own Atlas stops (one SilverStar, not a second catalogue), each a
photographic card with **+ My day** (the guide's own day), **Save** (the shared
boards) and **Who's in?** (the phone's share sheet — texting is the channel). The
crew's doors open the shared experiences rather than SilverStar copies of them:
Snow Day, a daily and a weekly challenge from Snow Day's safe catalogue, Sesh
Wars, Mountain Pulse questions (People's Pulse, prompts not polls), Date Night,
the hockey site for game night, and Christmas in the village in season. A
sentence box asks Discovery at SilverStar. Openly licensed photographs of
SilverStar itself (credited, dated 2007–2014) set the mood of the page and its
doors only — never a find's picture (2026-11-13 rule unchanged). The resort
dashboard (season facts, official links, cameras) moves below, intact. One
composition; it answers no open question below, and builds nothing in §13/§14.

_Every mountain is one template 2026-12-16_ (owner brief "P0 — Operation First
Chair: the mountain experience standard", mission 1965;
`docs/product/mountain/FIRST-CHAIR-M1965.md`): **Snow Day is the mountain
gateway** — choose a mountain, plan a personal or crew snow day, find Sesh Wars,
nothing mountain-specific before a mountain is chosen. **Every mountain front
page is one composition with its own configuration**
(`src/domain/mountain/destinations.ts`, `src/app/snow/_mountain/MountainHome.tsx`):
welcome → the mountain today (Atlas's reading with its source and age, never
invented) → what's happening (Today · Tomorrow · This weekend · Upcoming, and
Christmas in season; nothing past is offered) → things to do (only activities
Atlas holds a record for there) → eat, drink & après (coffee, lunch,
restaurants, pubs) → off the beaten path (equal cards; a featured business is
one card among them, never a banner) → a map → make it a day (curated kinds of
day opening Snow Day, Date Night, the village guide, Christmas) → bring your
crew → Sesh Wars (one competition, each mountain its own page in it). One
navigation on every mountain (Overview · Mountain Today · What's On · Things to
Do · Eat & Drink · Map · Plan a Day). White and warm-white pages with the
mountain's own photographs and accent colour; the dark treatment is kept for
Sesh Wars. A page says it is an independent guide, not the resort's. SilverStar
is the flagship configuration and Big White the second, sharing no
mountain-specific code. **This supersedes**, for SilverStar, the 2026-12-15
paragraph's order (the moment no longer reorders the page; it names the hour
over _the mountain today_) and its dark composition; its capabilities (+ My
day, Save, Who's in?, the crew day carrying picks, Mountain Pulse, game night,
the Sesh door that points itself, the sentence box, the full report) are kept.
Shared UI across the mountains of one Experience; it answers no open question
below — §15.1 (what an Experience is) stays open — and builds nothing in §13/§14.

_A mountain page makes a day, not a directory 2026-12-16_ (owner brief "P0 —
SilverStar: make it a day", mission 1970; `docs/product/mountain/SATURDAY-M1970.md`):
the shared template gains, near the top, **Your day** — a date in the address
(`?date=`) and, for that date, the resort's published season and lift hours with
their caveat, an early coffee, a late lunch, somewhere to meet and what is dated —
each row carrying + My day, Save and Who's in?. Beneath the snow it names **open
lifts and runs** area by area (individual names the moment Atlas supplies them), and
the page gains **Where to stay** (the operator's own booking pages, never a rate or
a vacancy), **passes, the road and a Christmas tree** (somebody else's pages, linked
and named; no spot is named that Atlas does not hold) and **Beyond the mountain**
(Discovery not held to the mountain). Accommodation sits in its own section a
visitor navigates to, so §12's "a bed is asked for, never offered" (Discovery's
feeds) is unchanged. It answers no open question in §15 and builds nothing in
§13/§14.

_A mountain page shows one thing at a time 2026-12-16_ (owner brief "P0 —
SILVERSTAR: make it an awesome day", mission 1975;
`docs/product/mountain/AWESOME-DAY-M1975.md`): the mountain's name leads the
hero; a date and a sentence sit at the top; a category bar stays on screen and
the page shows only the chosen category (the day, conditions, lifts, coffee,
lunch, après, events, lessons, stay, nearby, map, crew), the date and category
both in the address. A sentence is read by rules to the panel that answers it,
else to Discovery held to the mountain. **Stay or drive** is a side-by-side
from stated facts with a "leave by" from the visitor's own drive time. This
supersedes the 2026-12-16 paragraphs' long single-page order; capabilities are
kept. It answers no open question in §15 and builds nothing in §13/§14.

_A sentence plans a day, 2026-12-16_ (owner brief "P0 — GIVE GO HAVE A DAY
REAL INTELLIGENCE", mission 1983; `docs/product/plan/PLAN-FROM-WORDS-M1983.md`,
[ADR 029](architecture/decisions/029-one-planner-a-model-reads-meaning-words-keep-facts.md)
proposed): this amends the paragraph above. A sentence that asks for a day —
who, when, money, "what should we do" — no longer opens the one category a
keyword matched; it opens **Plan your day**: what was heard as chips, a timed
day of Atlas records with why each fits, + My day / Swap / Not this, notes on
what Atlas doesn't say, and refinement in words. It is one Passport planner,
not a mountain chatbot: any mountain or Discovery town, themed for Christmas,
Date Night, families or snow. **Words keep the facts** (date, times, money,
counts, ages, place); a configured model reads meaning and chooses among
Atlas's candidates; without a model the rules plan. Category chips, the date
and the category bar stay deterministic. The page's date is the day planned,
everywhere on the page. It informs §15.13 and answers nothing in §15.

_Date Night joined the menu 2026-11-08_ (mission 642): six, each opening its
own route (`/datenight`) under its own access rules.

_CourtQueue arrived 2026-11-10, deliberately not on the menu_ (owner brief
"P0: Build CourtQueue"; `docs/product/badminton/README.md`, ADR 017):
drop-in badminton for one club, reached by its own link, `/badminton`, with
its own name-and-PIN players. Whether it belongs in the Experiences menu is
the owner's call; this paragraph does not make it. Its real-world release
(2026-11-10) made two of its rules canonical for it: _nobody plays a game
CourtQueue didn't assign_ (four named players, every game), and _nobody is put
back in line but by themselves_ — after a game a player taps BACK IN THE QUEUE.
Its Clubhouse (2026-11-10, ADR 017 amendment) made a third canonical for it:
_one chat for the whole club, no private messages_, and a challenge is a
request that reserves nothing and never goes ahead of the queue.
_Everyone belongs_ (2026-11-10, owner brief "P0: Everyone belongs") made a
fourth canonical for it: _CourtQueue never rates, ranks or compares players_.
No skill levels, no courts for a level, no scores, win records, points or
boards; a player says only what kind of game sounds fun tonight, and can
decline to say. _Play. Learn. Grow. Together._ (2026-11-12) refined this:
an optional level and a playing mood are **private guides** for suggesting
games and for the player's own learning, never shown to anyone else and never
a barrier (ADR 017, amendment 2026-11-12).
_Amended 2026-11-11 (owner brief M737, "Ship Badminton and Sesh Wars now")._
Lorne's decision, verbatim: **"The latest owner requirements supersede the old
doctrine prohibiting scores and player comparisons."** This answers M735's open
question. It is built, as M735 recommended, as a separate, clearly labelled
**Badminton Game Night demo** (`/badminton/game-night`, reached from
`/badminton`): 25 fictional players with levels 1–5, doubles on four courts,
match scores, wins and losses, games played, a waiting queue with estimated
waits, automatic rotation, kept in the visitor's browser with a Reset Demo
button, and no sign-in or database. The club app's real players are still not
scored or compared — `belong.test.ts` and the engine are unchanged — so whether
the real CourtQueue night should now show scores is a further owner call, not
something this amendment decides. Badminton Game Night and Sesh Wars are both
in the Experiences menu (`src/lib/experiences.ts`), at the owner's direction
in the same brief.

_Amended 2026-11-12 (owner brief M757, "P0 — BADMINTON: 25-PERSON LIVE LAUNCH
TOMORROW")._ The further owner call above is answered: the **real** CourtQueue
night now records final scores and shows wins and losses, games and history
(ADR 017, amendment 2026-11-12), on four doubles courts, with an email address
at sign-up. It still never ranks, rates or tiers players; the club table is in
name order. The earlier "never rates, ranks or compares players" rule is
narrowed accordingly: scores and win/loss records are now allowed, ladders are not.

_Amended 2026-11-12 (owner brief M779, "COURTQUEUE: FINISH CONFIGURABLE DROP-IN
PLAY")._ Lorne's decision, which supersedes the earlier "courts are for
everyone, never for a level" rule: **court eligibility is optional and the
organizer's to configure.** The default is _open play_ — every player eligible
for every court. In _guided play_ the organizer sets a lowest level per court
(any number of courts; the venue's configured count); a beginner is never
assigned to an advanced-only court, and an advanced player may play a beginner
court. CourtQueue remains drop-in, not a tournament: after every game all four
leave, nobody stays on, the longest-waiting eligible and willing player goes
first, immediate repeats are avoided while others wait, and a pass never
blocks a court. Levels are for choosing courts, shown to the organizer only,
never on a player's card, and never used to balance teams (ADR 017, amendment
2026-11-12 "court eligibility").
---

## 11. Current near-term direction

Current generic Passport work focuses on making Discovery:

- visually strong
- time aware
- location aware
- environment and weather aware
- organised around activity and human intent
- better organised than a giant entity list
- better at presenting possibilities
- better at cards and hierarchy
- increasingly aware of user context
- progressively constrainable
- capable of collecting reactions
- connected to a meaningful **Want → Do** loop

This section is the near-term direction. It is **not** a backlog, and listing a
direction here is not pre-approval to build it.

---

## 12. Generic Discovery — "boring" does not mean bad

Generic Discovery is the relatively sober side of Passport. **Boring does not
mean bad.**

It should be: visually excellent, clear, immediate, intelligent, time aware,
location aware, weather aware, context aware, organised around human intent,
full of strong possibilities, easy to constrain, easy to react to — and
**obviously more useful than a directory**.

The feeling it should create:

> _"I am going to find a hell of a day here."_

Generic Discovery serves someone who has at least some idea of what they want,
or who is willing to browse possibilities.

**On `gohaveaday.com`, Discovery is the homepage.** Typing the domain opens
Discovery directly — the root of the domain is served by the one `/discovery`
implementation, with no landing page, no introduction and no extra click in
front of it. (Decided 2026-10-14; the root is a rewrite, not a copy, so there
is still exactly one Discovery.)

### Discovery leads with a sentence (decided 2026-10-16)

From the owner's _Discovery 2.0_ brief, recorded in
[ADR 005](architecture/decisions/005-discovery-leads-with-a-sentence.md):

- **The front door asks "What kind of day are you looking for?"** and takes an
  ordinary sentence. A handful of starting points (_Surprise me, With the kids,
  Rainy day…_) are sentences handed to the same reader, not categories. The
  who / when / how-long / how-far rows are kept, working and **secondary** —
  behind one line on every screen size.
- **Discovery remembers the conversation.** Each later sentence changes what it
  mentions and leaves the rest alone (§2.5's rule), so "actually, indoors" does
  not start over. The sentences are the state, in the URL.
- **Activities are named in a person's words, evidenced by Atlas's.** Passport
  groups Atlas's affordances, subtypes and play features into human activities
  ("Hiking & walks", "Movies", "Paddling"); a place belongs only where Atlas
  listed a word the activity recognises, and the card says which word. This
  replaces the earlier rule that Passport offers only Atlas's raw verbs.
- **AI reads; Atlas decides.** A model may fill what the words left unread, from
  closed sets only; it never names a place or states a fact (§3).

### One search box (decided 2026-10-16)

From the owner's _One search, one intelligent experience_ brief, recorded in
[ADR 006](architecture/decisions/006-one-search-box.md):

- **Discovery has exactly one text box** — the sentence box. The name search
  that sat above the results is gone; a place said by name ("Davison
  Orchards") is answered in the same box, inside the answers already given
  first and further only when nothing inside them matches, saying so.
- **The rows, the kind of thing, and looking everywhere live under _Refine_**,
  one line beside a count of what the answers leave. Nothing there is asked
  before results.
- **The editorial sections listen to the conversation.** Once something is
  said, _Happening today_, _Get outside_ and the rest draw only from what fits
  it — a stated drive, the sky asked for, what was refused — and a section
  with nothing that fits is not shown rather than filled.

### A named place holds the whole page to its ground (decided 2026-12-01)

From the owner's _P1 — LIVE QA: Discovery must honour user intent_ brief (M1324),
for the sentence _"I'm going to SilverStar this Saturday… restaurants and fun
things to do without leaving the mountain. Surprise me."_:

- **A named place it holds to its radius, for every section.** Where a town
  is listed with a radius, naming it in the sentence measures every section and
  the answer from that town, on the same Atlas-measured radius a _within N km_
  row uses: 8 km for the SilverStar village (`src/domain/discovery/onSite.ts`).
  The page no longer falls back to the whole area the town sits in. Towns not
  listed (Vancouver, Vernon) keep the area-wide page.
- **Silence still places nothing on the mountain.** A subject Atlas has not
  measured counts only if its own stated words say it is at the place, or its
  stated coordinates fall inside the radius.
- **One thing, shown once.** On a named place the answer's picks lead, and no
  later section repeats them; records Atlas holds twice on one spot are shown
  once.
- **A "worth the drive" sentence is not held to the place.**

_Open, not decided here:_ which other towns earn a listed radius. Vancouver
is not listed: a 15 km circle around a city is nearly empty in the corpus. Adding
a town is a product decision, recorded here, not a tuning knob.

### The homepage names what is in season, in one row (2026-11-29)

From the owner's _GoHaveADay — Seasonal experience discovery_ brief (mission
1187):

- **One compact strip of plain links** under the questions — no banner, no
  popup, nothing that pushes the first answers off the first screen. It
  replaces the lone "I Am October" link. `SeasonalShowcase`, fed by `SEASONS`
  in `src/lib/seasons.ts`; Christmas, Winter, Valentine's, Spring, Summer and
  Halloween are named there.
- **The active season is chosen, never computed** (`ACTIVE_SEASON`), the same
  rule as the Seasonal Archive above: a person confirms the content is
  current. Today: Go Have a Christmas · Snow Day · Sesh Wars · Winter
  adventures (Discovery already answering "winter").
- Audit of ordinary search: [`product/search-audit-m1187.md`](product/search-audit-m1187.md).
  This answers no question in §15.

### Every activity is findable (decided 2026-10-16)

From the owner's _Discovery activity taxonomy and explorer_ brief, recorded in
[ADR 007](architecture/decisions/007-activity-explorer.md):

- **The full range of activities is discoverable, not just the popular
  ones.** Behind one _All activities_ link sits every activity Passport
  recognises in Atlas's words, on nine shelves (Outdoors, Adventure, Water,
  Winter, Arts & Culture, Entertainment, Family, Food & Drink, Relaxation).
  A rare activity with one place is listed. An out-of-season one says when it
  usually is. The page itself stays uncluttered: the row under Refine still
  offers a handful.
- **Near, further away, and nothing yet are three different answers**, and
  the explorer shows which one applies to each activity.
- **The shelves are Passport's; membership is still Atlas's.** Atlas has
  Activity entities and no grouping above them, so the shelves add a layer
  over Atlas's vocabulary rather than replacing it.
- **Picking an activity is saying it**: the same reader and the same answer as
  a typed sentence.

### Locals tell us what a directory never has (2026-11-09)

From the owner's _P0: Local Insider Network_ brief (mission 683), with the
storage choice **proposed** in
[ADR 018](architecture/decisions/018-local-insiders-queue-in-front-of-atlas.md)
and the product in [`product/insiders/README.md`](product/insiders/README.md):

- **Anyone can say "know something we're missing?"** — in words, out loud or
  with a poster — and Passport reads it into an event, club, experience or
  community for them to check. A person reviews it before it is public;
  invited ambassadors look after their town; trusted ones publish their own.
- **Nothing is said that nobody checked.** A date, a registration link or an
  organizer appears only once someone checked it against a page; a past
  event shows as past until its next date is confirmed; members-only things
  wait for the organizer's permission.
- **Published listings are handed to Atlas** as sources to read, and shown on
  Go Have a Day in their own section ("From the locals"), never mixed into
  Atlas's results. Whether Passport may show them before Atlas has read them
  is the owner's call (ADR 018, _The conflict_).
- **Discovery lead time** — how many days before it starts we first heard of
  an event — is the network's measure (a shadow of §1's, kept honest by it).

### Anyone can suggest something, from any experience (2026-11-23)

From the owner's _Universal Community Contributions_ brief (mission 1005),
recorded in [`product/contributions/README.md`](product/contributions/README.md)
with storage and identity **proposed** in
[ADR 025](architecture/decisions/025-one-suggestion-queue-for-every-experience.md):

- **One "+ Suggest something" on every experience** — Go Have a Day,
  Christmas (_+ Suggest a Stop_), Hockey Night, Snow Day, Date Night, and any
  future one by mounting the same component. A name, a kind and a place; the
  rest optional; no account; the experience it came from is captured, never
  asked. **Build once, improve everywhere**: no experience builds its own.
- **Nothing a contributor sends is public.** Every suggestion waits in one
  administrator queue (`/contribute/review`); approved ones are copied to
  Atlas by hand, or their website is queued for Atlas to read. Automatic
  ingestion is deliberately not built yet.
- **No arbitrary caps on contributing.** The Christmas lights map's daily cap
  (five anonymous, ten signed in) is gone; a burst is asked to pause for a
  minute, spam is handled by moderation, and twenty-five real things in one
  session go in. _Make contributing easier than complaining that something
  is missing._
- **Contributors are thanked at once and rewarded on approval**, with five
  milestones shared across every experience (1 · 5 · 10 · 25 · 50). Pending
  earns thanks; duplicates and spam earn nothing. An anonymous contributor
  is recognised on one device only, and the product says so.

This is one step on the §2.10 return path (a person tells Passport what the
world has that Atlas lacks). It answers no question in §15; §15.15 is
informed, not resolved: a suggestion is facts for a reviewer, not a vote.

### Local favourites are recommendations, not ads (2026-11-22)

From the owner's _Feature two early local supporters_ brief (mission 1007),
recorded in [`product/local-favourites/README.md`](product/local-favourites/README.md):
Long John's Pub (SilverStar) and Alexander's Beach Pub (Kal Beach, Vernon) get
destination pages (`/favourites/<slug>`) and appear where they fit: between
Discovery's shelves within 30 km, as an optional stop after every Christmas
shelf inside the search's radius, at après on a SilverStar Snow Day, and after
a Sesh Wars session at SilverStar.

- **Editorial, and labelled so**: _Local favourite · our pick_. Never
  partner, official or sponsored without the business's permission. No
  specials, events, endorsements or unconfirmed hours. Where two sources
  disagree on hours, the card says so and offers the phone.
- **The Atlas entity is the record**; Passport keeps only the sourced facts
  Atlas lacks (location, contact, photos), each quoted with page and date, and
  asks Atlas for them. The same exception as Snow's published resort facts.
- **Christmas stays about the lights**: the pubs come after everything
  Christmas, small, as an optional stop.

Whether the cards should also say the pubs were early supporters is the
owner's call (record, _Open questions_). This answers no question in §15.

### One place page, for every place (decided 2026-11-23)

From the owner's _P0 — GoHaveADay shared place details overhaul_ brief
(mission 1041), recorded in
[`product/place-details/README.md`](product/place-details/README.md):
_Atlas provides intelligence; GoHaveADay provides the experience._

- **Every place Go Have a Day shows is drawn on one page** — an Atlas Place,
  a business Atlas holds as an Organization, a local favourite. Christmas,
  Hockey Night, Date Night, Snow Day and any other experience link to it and
  may add to it; they do not build their own place page. This settles place
  pages only: §10's "shared capability is not shared UI" still holds for an
  experience's own composition, and §15.1 stays open.
- **It leads with the place's own photographs and four actions** — Add to My
  Day, Save, Directions, Call. The business's website is a source, listed
  quietly; a visitor plans without leaving.
- **Website text is evidence, not the page.** Facts are sorted under the
  headings a visitor looks for; a long passage shows only its opening
  sentences, and sources, read dates and full passages are folded into
  _Sources & accuracy_.
- This supersedes the hand-made favourite page of the 2026-11-22 entry
  above: a local favourite is the shared page with an editor's note.

### "Been there. Done that." — people who did it say so (2026-12-15)

From the owner's _Avaware: finish the experience_ brief (mission 1926). On a
featured Off the Beaten Path experience a signed-in person can record that
they did it, add their own words and a date, and choose, explicitly, whether
to share. Private is the default; shared words are reviewed before they
show (an administrator's show at once); nobody gets a feed, followers or
reactions. Text first; photos and video are phase two. It answers no
question in §15 (it is a step on §2.9 REMEMBER and the §2.10 return path),
and "lived" state elsewhere is still undecided.

### The homepage has one "Off the beaten path", of equal cards (2026-12-15)

From the owner's _P0 — Fix Off the beaten path_ brief. The locals shelf and the
wide Avaware banner are one section: three equal photographic cards across on a
desktop, a sideways swipe on a phone, the whole card the link, each with a
date and a place, with _Know something we're missing?_ and _See all_ kept.

- **Nothing over, nothing text-only.** An event whose last day has passed, or a
  listing last held with no new date (The Night Pig, last held 2026-10-10), is
  not offered; it stays in the directory (`/local`) and returns the moment a new
  date is confirmed. A recurring club stays while its season runs
  (`scheduleUntil`). A card needs the thing's **own** photograph — never a
  stand-in, never the venue's. No local listing carries a photograph yet, so
  none is featured; Local favourites on Discovery are shown only with one.
- **Nobody dominates.** One card per business, chosen by a rotation that changes
  daily, so Avaware is an equal card that comes and goes. Its full profile and
  courses stay on its own page. A card is not repeated from a shelf above it.
- Atlas is asked for: photographs and a next date for the local listings, and a
  photograph for Alexander's Beach Pub. Answers no question in §15.

### A town page is a door into Discovery, not a directory (2026-12-08)

From the owner's _Go Have a Day organic growth engine_ brief (missions 1431,
1433), recorded in [`product/growth-engine.md`](product/growth-engine.md):

- **One reusable page per town** (`/places/in/<town>`), composed from Atlas;
  nothing hand-listed per town. **Atlas decides which town a thing is in**
  (its own stated locality), so a place sits on one town page only.
- **It lists only what can say something real** (the place page's own bar),
  shown once, no beds, no dated things, and **leads into Discovery for that
  town**, where the day is actually shaped. §1 still holds: the list is the
  evidence a day is there, not the product.
- **A town page earns a search index entry**: enough real things across
  enough kinds of day, and a lead a person wrote with its sources. A name
  swapped into a template never qualifies. Vernon is first.

This answers no question in §15.

### A new market is shown only as far as Atlas holds it (2026-12-21)

From the owner's _P1 — United States market launch_ brief (mission 2209), recorded
in [`product/markets/README.md`](product/markets/README.md): Go Have a Day is a
North American brand, but Atlas's corpus is not yet. Measured on the production
corpus that day, Denver has 384 events and nothing else, Park City 74 events and
nothing else, Salt Lake City one event.

- **`/markets/denver` and `/markets/utah` say what is on** — today, this weekend,
  the next 30 days, what is running — from Atlas's own dated events, and **list
  every other capability** (date night, family, ski, road trips, game days, food
  and drink, a whole day) **as "not yet" with the number behind it.** A capability
  turns on by itself when Atlas holds enough places of the right kind there
  (12 described records); no flag is edited. §7's _a fiction_ and §12's _silence
  removes nothing_ both apply: a page for a place we cannot send anybody around
  is not launched.
- **A market with fewer than 12 dated events is a 404**, is not offered to a
  visitor, and is never listed. A market is indexable only with a written,
  sourced lead, enough events and enough venues (the town-page rule).
- **Dates, never clocks:** Atlas keeps one timezone and drops the publisher's
  offset, so a stated date is the fact and no hour is printed.
- A visitor near Denver, Salt Lake City or Park City is offered one line on
  Discovery; everyone else sees nothing new.
- **Named, not resolved:** the shared location picker (ADR 020) still covers BC
  towns only. Adding US towns would offer planners a start with no places to
  build a day from; it waits for Atlas places. Answers no question in §15.

### Sourced guides where Atlas has no places yet (2026-12-22)

From the owner's _P0 — Growth and market launch_ brief (mission 2211), recorded in
[`product/markets/GUIDES-M2211.md`](product/markets/GUIDES-M2211.md): the owner
told this mission not to wait for Atlas and to source destination content
independently. `/markets/<market>/guides` therefore holds guides (a list with a
lead) and day itineraries (the same, in the order of a day) for Denver and Utah.

- **Every stop is a place plus one sentence a fetched page states, the page, the
  day it was read, and a verbatim quote that was machine-checked against the
  page text.** No stop without them is shipped. This is the Snow-resort-facts and
  local-favourites exception (Passport keeps a sourced fact Atlas lacks), widened
  from a handful of businesses to a destination's stops.
- **No price, opening hour, ticket, season date, distance or superlative is
  printed** (a unit test fails the build on one), and each page sends the reader
  to the place for them. No restaurant is recommended: none is sourced.
- **Atlas stays the record when it has one.** These pages are an interim, labelled
  independent guide; when Atlas holds a place it should replace the stop.
- **Named, not resolved:** §17's "Atlas understands; Passport inspires" and §1's
  "not a directory" are strained by a hand-sourced list. The owner's brief
  overrides for this launch; whether the stops should move into Atlas
  (and by whose mission) is open. Answers no question in §15.

### Something new: ideas you never considered, on five boards (2026-12-17)

From the owner's _P0 — Operation Make 2027 Interesting_ brief (mission 2014),
recorded in [`product/something-new/README.md`](product/something-new/README.md)
with the ELL and ELK Calendar seams **proposed** in
[ADR 030](architecture/decisions/030-something-new-hands-intent-to-learn-and-calendar.md):

- **`/new` offers things a person never thought of** — amateur radio, welding,
  sausage making, avalanche education, hunting education, clubs, classes,
  adventures with kids, things for couples — as Passport's own _ideas_, each
  said to be an idea and none naming a venue, price, date or availability (the
  2026-11-17 "an experience need not be a listing" rule). Real clubs, classes and
  places beside an idea are **Atlas's own records, shown with the word of theirs
  that matched**; where Atlas holds none, the card says so and offers the shared
  suggestion queue. Atlas has no Course, Instructor or Club entity yet (Atlas
  ADR 054), so Passport does not call a record one.
- **Five boards** — _learn, experience, explore, together, never considered_ —
  kept on the person's device with no account. Items can be shared as a
  read-only link (boards, never the diary), made into a day in Go Have a Day, or
  given a time and exported as `.ics`.
- **ELK Learn and ELK Calendar are reached by interface and file, not
  duplicated.** Passport may hand ELL an intention, never a result; it keeps no
  skill level or progress. ELK Calendar is private and has no API Passport may
  call, so scheduling is the standard file; both ports say _not connected_.
- **Named, not resolved:** it is a Labs entry (_Experimental_), not on the bar
  (§9, 2026-11-17); boards are device-local and whether they become Atlas
  boards beside My Stuff is open; idea tiles are drawn, not photographed (no
  stand-in photograph for a find, 2026-11-13; immersive media is §13). It
  answers no question in §15 and builds nothing in §13/§14.

### Real pictures, live possibilities, fast (decided 2026-11-13)

From the owner's _P0 — Go Have a Day: fix Discovery production experience_
brief (mission 817: _"NO IMAGES. SHITTY. SLOW AS FUCK."_), implemented in
`src/domain/discovery/hygiene.ts` and `DiscoverySections.tsx`:

- **Never an unrelated stock photo.** Atlas's stand-in pictures of the _kind_
  of thing (`category`, `representative`, Atlas ADR 106) are not shown on
  Discovery, even labelled. This reverses the earlier implementation, which
  showed them with an "illustrative" label; a card with no picture of the
  thing, its venue or its organizer gets the text treatment instead, and the
  pictured cards lead each section.
- **What is over is not sent.** A dated thing whose last day has passed (in
  Vancouver time) is left out of Discovery's pool altogether, not only out of
  the sections; so is anything named for Halloween with no date of its own
  from November to August. The Halloween rule reads a name, not an Atlas fact,
  and goes when Atlas states seasons (Atlas mission 816).
- **A bed is asked for, never offered.** Accommodation stays behind
  "Somewhere to stay" and is kept out of _Near you_ and _More to explore_.
- **What Atlas places here leads** (owner brief M845, 2026-11-14): every
  section orders what is in the page's area, then what Atlas has not placed,
  then what is elsewhere, and a photograph does not lift a card out of that
  order. A reorder only — silence still removes nothing — so on a page about
  Vernon an unplaced Ottawa event can still close a short event shelf.
  Whether unplaced events should be held out of the time-led shelves is the
  owner's call (`product/go-have-a-day/production-polish-2026-11-14.md`).
- **The page opens on a spotlight**: the first section leads with one large
  pictured card. On a desktop the other sections are rows of four rather than
  sideways carousels; a phone keeps its swipeable shelves. _Near you_ holds
  its room from the first paint so its arrival does not move the page.

This answers no question in §15.

---

## 13. Inspiration — preserved, fenced off

Inspiration is closer to **why this project was created at all**.

It should eventually produce:

> **"HOLY SHIT."**

Adrenaline. Emotion. Cinematic excitement. Surprise. Desire. Experiences people
did not even know they wanted.

Future thinking that belongs here: high-energy skiing media personalised to the
person; beautiful immersive video; the old experimental Discovery concepts;
highly emotional presentation. The emotional response was compared to a **movie**
rather than to an app.

> ### DO NOT DESIGN OR IMPLEMENT INSPIRATION YET.
>
> Inspiration is intentionally unresolved. It is a known rabbit hole. The vision
> is preserved here precisely so that a fence can be put around the
> implementation.

The distinction between **generic Discovery (§12)** and **Inspiration (§13)**
must be preserved. They are different products of different emotional register
sharing one knowledge base.

---

## 14. Future vision — explicitly NOT current scope

Everything in this section matters and **none of it is today's backlog.** It is
recorded so a future agent does not conclude that Passport's ambition stops at
swipe gestures — and equally, so nobody reads it as approval to start.

### Multi-person and sensor vision

The long-term idea is far more ambitious than phones and clicks.

> Four people in one room. Maybe one camera sees the room, or maybe everyone's
> phone participates.

With appropriate consent and privacy, future context could include sound and
noise, movement, facial expressions, group energy, reactions, who is present,
and the physical environment — in order to understand whether the group is
excited, bored, interested, laughing, disengaged, or reacting strongly, and to
make the experience better.

### The complete not-now list

- immersive Inspiration
- multi-camera sensing
- facial-expression interpretation
- group-environment sensing
- body and environment sensors (including the body-temperature ambition, §2.1)
- elaborate social games
- full cross-ELK context
- an autonomous day companion at maximal depth
- speculative future interfaces

**These ideas matter. They must not hijack current implementation.**

_Named 2026-11-10:_ Sesh Wars (a rider-versus-rider video competition with
votes, chirps and patches) was built because the owner's brief asked for it
by name. Whether it is an "elaborate social game" fenced off by this list, or
a §6 "shared challenge" made bigger, is the owner's call and is recorded as
open in `docs/product/snow/SESH-WARS.md` §9. It does not lift this fence for
anything else.

---

## 15. Open questions — honestly unresolved

These are **not** answered. A clearly stated open question is better than fake
certainty. Do not invent an answer here to make the document feel finished.

1. **Experience architecture.** Theme + filtered corpus, or distinct product
   compositions on shared capabilities? (§10)
2. **Inspiration interaction model.** Entirely unresolved. (§13)
3. **Reaction states — exact set and names.** How many, and what distinguishes
   them? (§2.2) _Christmas lights pins carry the owner's five playful
   reactions (2026-11-10, Pin the Magic): a community tally about a display,
   one of each per account, not a taste signal about the person. That leaves
   this question open for Passport._ _The owner's 1–5 star rating
   (2026-11-14, Lights Map 2.0) is the same kind of thing: a community
   rating about a display, one per account per season, never a signal about
   the person rating._
4. **Planning UI.** What SHAPE actually looks like. (§2.5)
   _Answered narrowly for adventures (ADR 010, 2026-10-21): a day of an
   adventure is shaped in Go Have a Day and saved back; a weekend is shaped
   a day at a time. What SHAPE looks like beyond that stays open._
   _Amended for adventures (ADR 012, 2026-10-23): a day can also be shaped on
   the adventure itself — in words, with a preview and an Undo, or by Keep ·
   Replace · Move · Remove — using the same engine; Go Have a Day stays the
   full workbench._
   _Narrowly again for one Date Night (2026-11-02, §15.12): a night whose
   stops are mostly not Atlas places is shaped as a timed itinerary laid out
   around the sunset, edited in place in words or by hand._
5. **When to proactively ask for constraints.** How Passport judges the moment.
   (§4)
   _Answered narrowly, for building a day only (ADR 003, 2026-10-11): a day
   needs a starting town, and Passport asks rather than picks one._
   _Amended 2026-11-10 (ADR 020, owner brief "Universal Location
   Experience"): a day with no start of its own begins from one remembered
   place shared by every experience — chosen, already-granted, or an
   approximate region said as a guess — shown on a bar with one **Change**
   control. Passport still never hides the assumption; it no longer asks
   first._
   _Answered narrowly for Discovery's sentence box (ADR 005, 2026-10-16):
   results first, then at most one question beneath them — how much time, how
   far, how old, in that order and only where unknown — and no more than two
   questions in a conversation. The helper beyond that box stays open._
   _Answered narrowly for adventures (ADR 012, 2026-10-23): starting an
   adventure is the ask — its days are sketched unless the person turns that
   off — and inside an adventure they opened, Passport may offer places they
   saved. Discovery and Saved still offer nothing unasked._
6. **How the Passport helper manifests.** Inline? Ambient? Something else? Not
   assumed to be a chatbot. (§4) _Discovery's sentence box (ADR 005) is one
   inline answer to this — a remembered conversation with no persona — not the
   general one._
7. **What telemetry and behavioural signals are appropriate.** (§5)
8. **Privacy and consent boundaries for richer context.** Especially anything
   in §14.
9. **How cross-ELK knowledge is shared.** (§2.1)
10. **How live mode should interrupt — or stay silent.** (§2.7, §6)
11. **How feedback influences personal versus shared knowledge**, and what may
    flow back to Atlas. (§2.10)
12. **How group / multi-person experiences work.** (§6, §14) First concrete
    case: GO HAVE A CONFERENCE (2026-10-11,
    `docs/products/go-have-a-conference/VISION.md`), a pilot that should
    _inform_ this question, not answer it. _Partly answered 2026-10-12, at
    the level of capability only:_ every group thing shares one
    Passport-owned membership, invitation and shared-plan foundation, with
    kind-specific facts in typed extensions
    (`docs/architecture/decisions/009-one-group-foundation.md`). Still open:
    how a group experience should feel, live and adapt; whether a group plan
    needs a commitment state (§2.6, item 14); who may invite; what an
    invitation reveals.
    _Informed 2026-10-23 by Conference, together_
    (`docs/products/go-have-a-conference/TOGETHER.md`): one conference may
    plan things together (one or several days, everyone or selected
    coworkers, _I'm in / Maybe / Can't make it_ per day), talk, share photos,
    and — by an owner decision recorded in
    [ADR 011](architecture/decisions/011-find-my-people.md) — share where
    they are, opt-in and for a limited time. That is one composition for one
    kind of group; the general question stays open.
    _Informed 2026-11-02 by Powder Day_ (`docs/product/snow/SHARING.md`): a
    snow day is a group that plans a day on separate phones — options and
    one vote each, the host locking the choice, chat, predictions and
    challenges whose points everyone sees alike — and whose announcements
    and shared photos are the adventure core's (ADR 014), not its own. One
    composition; the general question stays open.
    _Informed 2026-11-07 by Snow Day, the mountain experience_
    (`docs/product/snow/MOUNTAIN-EXPERIENCE.md`, ADR 015): pressing **Start your
    snow day** is a mode change on that phone alone — big buttons, the sky,
    lunch, heading out and an après vote — and a shared snow day may opt in to
    showing where its members are, for a while, only to others doing the same
    (the ADR 011 shape, now for a second kind of group; awaiting the owner's
    confirmation). One composition.
    _Informed 2026-11-08 by Snow Day, the mountain come alive_
    (`docs/product/snow/ALIVE.md`): a snow day opens on one sentence ("SilverStar
    opening weekend, four of us, one doesn't ski"), read by rules and echoed
    back, and its plan is a dashboard of the things the day turns on rather
    than a stack of forms. The resort's own published facts (opening day, lift
    hours) are quoted with their source and the date they were read, never
    shown as live; Atlas supplies the places, and where Atlas has none (no
    lunch on SilverStar) the plan says so and an acquisition request is
    written instead. Each stop of the suggested day says whether it is
    locked in, the crew's pick, published, an Atlas suggestion or Passport's
    suggestion (§5). One composition.
    _Informed again 2026-10-23 by the executive overhaul_
    (`docs/products/go-have-a-conference/EXECUTIVE.md`): a conference's
    overview leads with what matters at this point of the trip — before,
    arrival day, during, after — from the organiser's published agenda and
    the plans colleagues made, kept visibly apart. Still one composition.
    _Informed 2026-11-01 by Go Have a Christmas_
    (`docs/product/christmas/README.md`): a group's host can announce a
    change that leads the page until each member has it, and members can
    share photos, traditions and finished challenges with the group. One
    composition; the general question stays open. _Where shared memories
    live is decided (owner, 2026-11-01, [ADR 014](architecture/decisions/014-adventure-notices-and-shared-moments.md)):_
    memories a person explicitly shares with an adventure are visible to its
    members and nobody else; personal memories stay private. _Private memories
    follow their owner (2026-11-10, owner brief "After you choose",
    `docs/product/adventures/MEMORIES.md`): kept against the account, readable by
    that person alone, so a memory is not lost with a phone._
    _Informed again 2026-10-24 by Sycle Summit_
    (`docs/products/go-have-a-conference/SUMMIT.md`, ADR 013): during a
    conference Home is a companion that counts down to what's next; a
    person's own schedule is a convenience on their device, never a gate to
    knowing where to be; a programme is the organiser's data, imported,
    never code. Still one composition.
    _Informed 2026-11-01 by Date Night_ (`docs/product/date-night/README.md`):
    a personal invitation that one person answers **without signing in**
    (picks, their own ideas, places, a message), readable only by the
    person who planned it. It is built on the adventure core (kind
    `date-night`), with the no-sign-in answers as its own extension. This is
    one composition. Whether invitations in general may be answered without
    an account is still open.
    _Decided 2026-11-17 (owner brief "P0 — Date Night privacy")_: a
    **personal** night (Lorne & Jess) is served to its planner, signed in,
    and to nobody else. Its invitation, answers and answer endpoint give
    everyone else the same 404 as an unknown night. The public Date Night
    (`/datenight`) is unchanged. How the second person will open a personal
    night later is not decided here, and §15's open question stays open.
    _Informed again 2026-11-01 by Lorne & Jess_
    (`docs/product/date-night/LORNE-AND-JESS.md`): the public Date Night
    (`/datenight`, kind `date-night-plan`) makes one real day from five quick
    answers. It picks a checked Atlas place per beat (start, explore,
    experience, unwind), orders them so the outdoors is in daylight and
    dinner is at dinner time, and saves the result as an ordinary adventure
    day, so the shared journey, change-in-words and guide run it unchanged.
    The second person joins with an account through the core's invitation.
    One composition. It also shows that the shared builder does not yet order
    a day by time of day.
    _Informed again 2026-11-01 by The Markham Adventure, rebuilt_
    (`docs/product/date-night/MARKHAM-ADVENTURE.md`, mission 485): the night
    now opens on a few whole evenings to choose from (photo, drive,
    highlights, one button) and the five questions move into "plan it
    yourself". A chosen evening is written through the core (the adventure's
    name for it, its Atlas places as the day), so nothing new is stored. A
    place Atlas lacks (Crazy Creek) is named and checked by hand, never
    invented as a stop. Whether "pick from a few evenings" is how every
    Experience should open is still open.
    _Informed again 2026-11-02 by Date Night, finished_
    (`docs/product/date-night/FINISH-THE-EXPERIENCE.md`, mission 487): the
    night is one adventure with one itinerary. The adventures come first, as
    cards; choosing one writes its stops — places Atlas holds and things it
    doesn't (a forest road, a fire, a lake) — as the adventure's own day, and
    every change after that (the other ending, a sentence, Change · Move ·
    Remove · Add) edits that same day. A sentence is read deterministically
    with the Day Builder's clock readers and the night's checked places, and
    previewed before it is applied. The second planner, the second itinerary
    and the loose idea vote are gone. One composition.
    _Informed again 2026-11-02 by Date Night, made magical_
    (`docs/product/date-night/MAGICAL.md`, mission 495): the same structure,
    presented as invitations and a journey. Once an adventure is chosen it
    is the page's star and the others fold behind Change adventure. The
    title says when, from the leave time (an afternoon is not called a
    night), and names come from the people on it, not from code. The
    sentence reader says it reads by rules, not AI, and what it can't do; a
    place Atlas hasn't checked is refused, never invented. A capability
    whose table isn't applied says so instead of looking like it works. One
    composition.
    _Informed again 2026-11-02 by Date Night, shared_
    (`docs/product/date-night/SHARED-ADVENTURE.md`): the two people play
    before the night begins, and **texting is the channel, not an in-app
    chat**. Passport makes small things worth sending (a This or That, a
    challenge, a choice the other person makes, a note that opens at sunset),
    and the texted link opens that exact thing, through the invitation if
    they haven't joined yet. A new leave time is answered with honest ways to
    spend it (shorter, more light for the main thing, the other ending, a
    closer adventure, or the plan as it is with its warnings), never a
    silent shift. One composition; whether "no chat, things to text" holds
    for groups larger than two is open, and whether these small plays sit
    under §6 or §14's "elaborate social games" is the owner's call.
    _Informed again 2026-11-02 by Date Night, finished_
    (`docs/product/date-night/FINISH-POLISH-SHIP.md`): sending is two honest
    steps (make it, then send it from your own messages, with the link shown
    and copyable), and nothing ever says a message was sent. Each play says
    whose turn it is. Music arrives as a **Passport Soundtrack**: a Spotify
    link kept on the adventure as an ordinary item, opened in Spotify, with
    no sign-in, plus real Spotify playlists for the moods an Experience
    names. It is a shared capability with an experience-neutral component,
    used by one composition; whether other Experiences show it the same way
    is theirs to decide (§10).
    _Informed 2026-11-19 by Date Night: Connect & Play_
    (`docs/product/date-night/CONNECT-AND-PLAY.md`, ADR 024 proposed): two
    people play questions and games on one phone or two, joined by an
    unguessable link, with no account and nothing kept past a day. A second
    answer to "may invitations be answered without an account" for one
    composition only; the general question stays open. Named, not resolved:
    whether Most Likely To and Truth or Dare are §6 shared challenges or §14
    elaborate social games.
    _Informed 2026-11-10 by CourtQueue_ (`docs/product/badminton/README.md`,
    ADR 017): a group that lives one evening at a time on separate phones,
    where the product's job is fairness — fewest games first, the reason for
    each game said out loud, nobody's playing time shown to anybody else —
    and the phone's job is to be put down until it calls you. Its players are
    not Passport accounts, which departs from ADR 009's one foundation; that
    conflict is recorded in ADR 017 and left to the owner. One composition.
13. **Exact AI / deterministic responsibility boundaries.** (§3)
    _Informed 2026-12-16 by the planner_ (ADR 029, proposed): for planning a
    day, the words' deterministic reading owns facts (date, times, money,
    counts, ages, place) and a model owns meaning and the choice among Atlas
    candidates. One boundary for one capability, not the general answer.
14. **Product vocabulary for Want / Plan / Lived states.** (§2.9)
15. **"THIS ENTITY SUCKS" — a human correction loop back into Atlas.**
    Passport sees knowledge defects that Atlas cannot see from the inside: a
    description that only restates its own title, two records for one farm, a
    Vancouver suspension bridge with no location at all. The person looking at
    the card is the one who knows. The idea is a way for Lorne, an admin, and
    possibly a customer to flag an entity, say **why** it sucks, and have the
    entity, its context and the stated reason preserved as evidence feeding a
    bounded Atlas repair workflow — not a vote, not a rating, a reason.

    Unresolved: who may flag; whether a customer's flag and an admin's are the
    same object; how a reason becomes an Atlas mission without becoming a
    500-item complaint queue; and **what it is called**. The working name is
    deliberately recorded as _"this entity sucks"_ rather than softened to
    _"Something wrong?"_ — the register is part of the product decision and
    conventional UX politeness is not automatically the right answer here.
    **Not scoped. Not approved. Recorded so it is not lost.**
    _Informed 2026-11-09 by the Local Insider Network_ (ADR 018): a local
    listing carries **Something wrong?** for anyone, signed in or not — a
    reason in words, kept on the listing's trail for a reviewer, changing no
    fact. That answers it for Passport-held listings only; Atlas's own
    _entity-quality-report_ inbox (Atlas ADR 094) is not yet wired to
    Passport's subject pages, and who may flag an Atlas entity stays open.

---

## 16. Product language and personality

**Do not rewrite this doctrine into sterile corporate language.**

Passport is ambitious. It should be fun. It should sometimes be irreverent.

Phrases from the actual product thinking, kept so the register survives:

- "hell of a day"
- "OH SHIT"
- "DO IT DO IT DO IT"
- "slick AF"
- "fuck yes, but not today"
- "give me feedback asshole"
- "don't be a dick, share"

**These are not production strings.** They communicate the intended emotional
register: **excitement, energy, humour, confidence, humanity.**

They are preserved here so that a future author — human or agent — does not
quietly turn Passport into beige travel software by writing every sentence in
the voice of a hotel booking confirmation.

---

## 17. History is evidence, not authority

Related documents exist. They are **historical artifacts**: what we previously
built and previously thought. **They are not product authority.** Where they
conflict with this document, this document wins, and the conflict should be
named rather than quietly resolved.

**Inside this repository (version controlled):**

| Path                                           | What it is                                                                                                                                                                |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `docs/product/discover.md`                     | Current Discover **implementation** rules, measured against the live corpus. Operational truth about what the code does — not product intent.                             |
| `docs/product/october-experience-bible.md`     | October's product detail. Evidence of one Experience, **not** the Experience Contract (§10).                                                                              |
| `docs/passport/the-physics-of-passport.md`     | Motion and interaction doctrine for Experiences. Complementary, narrower: it governs _how things move_, not what Passport is for.                                         |
| `docs/architecture/`                           | Architecture, including `decisions/`.                                                                                                                                     |
| `docs/old-might-be-garbage/passport-vision.md` | Vision from 2026-07-25. Its core claim survives here: Passport is not a tourism website, an itinerary builder, or a recommendation engine. Folder name is a fair warning. |
| `archive/01-mission.md` … `archive/14-…`       | The original "Product Brain." `13-philosophy.md` is where _"one hell of a day"_ was first written down.                                                                   |
| `src/app/creative/archive.ts` (`/creative`)    | The ELK Creative Archive: every experiment, prototype, design round and founding document, with source, first commit and status. An index of history, not authority.      |

**Outside this repository (workspace root, NOT version controlled):**

| Path                                              | What it is                                                                                                                                                                  |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `../../docs/future/future-passport-experience.md` | The fullest prior vision (2026-08-11): the Atlas→Passport→memory→Atlas loop, serendipity, anticipation, traveler language. Compatible with this doctrine and worth reading. |
| `../../project-management/brand-principles.md`    | ELK-wide brand. _"Help people feel more alive." "Atlas understands. Passport inspires."_                                                                                    |

> **Warning about the workspace root.** `elk-passport/` is not a git repository.
> Anything at `../docs/`, `../project-management/` or `../CLAUDE.md` is
> **untracked, unbacked-up and invisible to anyone who clones this repo.** That
> is one of the reasons this doctrine lives at `app/docs/`, inside the Passport
> repository, where it can actually be committed, reviewed and pushed.

### Atlas and Passport

Atlas reasons about the world. Passport reasons about the person in front of it.
**Atlas understands; Passport inspires.** Passport consumes Atlas across a
defined boundary (see the workspace `CLAUDE.md`) and adapts what comes back into
its own product experience. Atlas's growth is only valuable here when it
eventually becomes real traveller value, rather than sitting in a schema.

---

## 18. How to use this document

**Read it before changing Passport product behaviour.** Specifically before
working on: Discovery, Inspiration, planning and itineraries, saved / wanted /
lived state, Experiences (October, Christmas, Skiing, Hockey), or AI UX.

**It is not a backlog.** Nothing here is an instruction to build anything.
Naming a direction is not approval to implement it, and it must not be read as
pre-approval later either.

**What it is for:** the next time a decision needs to be made about how Passport
should feel, what something should be called, whether a capability belongs in
Atlas or in Passport, whether an Experience is a theme or a composition, or
whether the thing being built is optimising for the real measure or a shadow of
it — **this is where to check first**, and where to honestly add to when the
thinking moves forward.

**When implementation and doctrine disagree, say so out loud.** The implementation
may be right and this document stale; the implementation may be an experiment
that was never product intent. Both happen. Neither is resolved by one side
quietly winning.
