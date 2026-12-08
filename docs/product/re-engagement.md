# Returning visitors: opt-in re-engagement (design)

**Status:** DESIGN ONLY, M1433 (2026-12-08). Nothing here is built. Building
any part that stores a contact (email address, push subscription) or sends
one a message **needs Lorne's approval first**: it is personal data and
consent (mission 1431 brief; doctrine §15.8 _privacy and consent boundaries_
is open and this does not answer it). Commercial use is further gated by
`COMMERCIAL-STRATEGY.md`.

## The problem, measured

Organic search can bring a person once (`growth-engine.md`). Today nothing
brings them back except their own memory: there is no outbound message from
Go Have a Day to a traveller. What exists:

| Piece                       | Where                                   | What it does                                           |
| --------------------------- | --------------------------------------- | ------------------------------------------------------ |
| Web push, VAPID, per device | `src/lib/courtqueue/push.ts`, `webpush` | CourtQueue players' own club notices, opt-in per phone |
| Hockey push                 | `src/app/hockey/_server/`               | A night's own crew, opt-in                             |
| Outbound email (Resend)     | `src/app/christmas/_server/notify.ts`   | Administrator only; never a traveller                  |
| Saved / boards / adventures | `src/lib/adventures`, boards            | What a signed-in person wanted, kept for them          |
| Returning-visitor count     | Vercel Web Analytics                    | Cookieless, approximate, aggregate                     |

So the plumbing to send exists twice (push) and once (email, admin only). The
consent, the content and the cadence do not.

## The design

**One rule above the rest: a message is something the person asked for, about
something they chose, and it stops the moment they say so.** No message is
ever sent because a visitor exists.

### What a person can ask for (three, and only three)

1. **"Tell me when it's on."** From a saved place, event or Experience:
   one message when what they saved has a new date, opens for the season or
   is happening this weekend. Atlas states the date; Passport only repeats it.
2. **"Remind me before our day."** From an adventure they are in: the day
   before, with the plan's first stop and the weather. (Hockey and Snow
   already do a version of this for their crews; this is the same promise
   for any adventure kind.)
3. **"The season's back."** From a seasonal Experience (Christmas, Snow,
   October): one message when it reopens next year. One per season, ever.

There is no newsletter, no "we miss you", no digest of things they did not
choose. Those are the shadow metric (doctrine §1) wearing the real one's
clothes.

### Channel

- **Web push first**: it holds no identity (a browser endpoint, not an
  email), it is per device, and the code exists. Unsubscribing is the
  browser's own control as well as ours.
- **Email second, only signed in**, to the account's own verified address,
  each message with a one-tap stop that needs no sign-in.

### Consent and storage (what needs approval)

- One table, `passport_follows`: `(who | device, what kind, subject id,
channel, created_at, stopped_at)`. No free text, no location, no age.
- Asked at the moment of the choice (the Save, the adventure, the season
  page), never on arrival; one sentence saying exactly what will be sent and
  how often. Off by default. No pre-ticked box.
- **Deleting the account or tapping stop deletes the rows**, not flags them.
- Counted in aggregate only: `Follow: asked`, `Follow: sent`, `Follow:
opened` (`?src=follow&via=push|email`, `attribution.ts`), and `Follow:
stopped`, by kind. Never joined to who.

### Cadence limits

At most one message per person per day and three per week across every
kind; quiet hours 21:00–08:00 Pacific; nothing about a thing whose date
Atlas cannot state.

## Questions for Lorne (the approval)

1. May Passport store a push subscription or email address **for a
   traveller** for these three purposes? (Personal data; §15.8.)
2. Push only first, or push and email together?
3. Which one ships first? Recommendation: **"The season's back"** on
   Christmas and Snow. It is one message a year, the easiest to explain,
   and the most likely to bring back exactly the people who had a great
   day last season.

## What this does not decide

§15.7 (what telemetry is appropriate) and §15.8 stay open. This proposes a
narrow answer for one purpose; it does not settle them.
