# Running the end-to-end suite

`npx playwright test` drives whatever is listening on `E2E_PORT` (default
3100; `playwright.config.ts` reuses an existing server, so start one whose
provenance you know). Nothing here needs real credentials: every store has a
memory shape, and Atlas has two local stand-ins.

The suite is not one server. Specs that share a memory store or a club night
disturb each other, and a few need a setting the default shape must not have.
This is the recipe mission 1354 classified and mission 1359 verified
(2026-12-02); the numbers are from that run.

## Build once

```bash
export TMPDIR=$HOME/scratch/tmp            # /tmp quota on Metatron
export NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:9 NEXT_PUBLIC_SUPABASE_ANON_KEY=placeholder
rm -rf .next && npx next build
```

The two Supabase placeholders are build-time: without them the middleware
refuses every request. Everything else below is read at `next start`, so one
build serves every shape.

## Atlas stand-ins

| Stand-in                        | Start                                                                                                      | Serves                                                                                                                            |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `scripts/critic/atlas-mock.mjs` | `node scripts/critic/atlas-mock.mjs docs/product/critic/evidence/atlas-candidates-2026-10-11.json.gz 3121` | the committed 2026-10-11 corpus, no distances, no `/travel/legs`                                                                  |
| `e2e/support/atlas-standin.mjs` | `node e2e/support/atlas-standin.mjs docs/product/critic/evidence/atlas-candidates-2026-10-11.json.gz 3123` | the same corpus with straight-line distances, `/travel/legs`, and Atlas's candidate-source queue; failure modes by `POST /__mode` |

Run the suite with `E2E_ATLAS=1` whenever the server has either; without it
the Atlas-backed specs skip. The corpus is dated: specs that look for pictures
or season hints on today's corpus fail on it (`card-titles:42`,
`discovery-one-search:58`, `nfr` "shelves scroll inside themselves",
`snow-silverstar:41`, `discovery-activities:48/111`), and so do the
`daybuilder` legs specs against the stand-in, which serves legs the mock does
not. Those are fixture facts, not product faults.

## Server shapes

Each line is one `npx next start -p <port>` with the environment shown.

**Product shape** — Discovery, Christmas, Labs, Insiders, Contributions,
Conference, Pulse, Fairview, Date Night, nfr:

```bash
ATLAS_API_URL=http://localhost:3123 INSIDERS_STORE=memory INSIDERS_TEST_IDENTITY=on \
ADMIN_EMAILS=admin@insiders.test DATENIGHT_PLAY_STORE=memory PULSE_STORE=memory \
FAIRVIEW3_STORE=memory FAIRVIEW3_PRESENTER_KEY=merlin \
CONFERENCE_STORE=memory CONFERENCE_SECRET=<32+ characters> CONFERENCE_GUEST_ORGANISERS=1 \
CONFERENCE_ARRIVALS=on RESEND_API_KEY=test npx next start -p 3120
E2E_PORT=3120 E2E_ATLAS=1 npx playwright test --workers=4
```

`ADMIN_EMAILS` must be exactly `admin@insiders.test`: `contributions.spec.ts`
and `insiders.spec.ts` sign the administrator in by that name through the test
identity cookie, and any other value fails test 5 of contributions with an
empty queue. `nfr.spec.ts` measures paint budgets: run it with `--workers=1`,
or its numbers are the load, not the page.

**Insiders with Atlas's queue** — `insiders.spec.ts` steps 3–4 check that a
published listing reached Atlas's candidate-source queue. That needs
`ADMIN_TOKEN` on the server and the stand-in's _URL_ (not its port, whatever
the spec's header says) in `E2E_ATLAS_STANDIN`:

```bash
INSIDERS_STORE=memory INSIDERS_TEST_IDENTITY=on ADMIN_EMAILS=admin@insiders.test \
ADMIN_TOKEN=test ATLAS_API_URL=http://localhost:3123 npx next start -p 3127
E2E_PORT=3127 E2E_ATLAS_STANDIN=http://localhost:3123 npx playwright test e2e/insiders.spec.ts
```

**Markets (Denver)**: the saved corpus holds no Denver record, so
`markets.spec.ts`'s two Denver tests skip unless the stand-in adds its own
fixture of fictional Denver events, dated from the day it starts
(`e2e/support/markets-fixture.mjs`). They need their own stand-in, so the
product shape's corpus is unchanged:

```bash
node e2e/support/atlas-standin.mjs docs/product/critic/evidence/atlas-candidates-2026-10-11.json.gz 3126 --markets
ATLAS_API_URL=http://localhost:3126 npx next start -p 3128
E2E_PORT=3128 E2E_ATLAS=1 E2E_MARKETS=1 npx playwright test e2e/markets.spec.ts   # 3 passed
```

**CourtQueue on a club night** — the club and tonight's night are one document
each, so every badminton spec wants a server nobody else is using:

```bash
COURTQUEUE_STORE=memory COURTQUEUE_CLOCK=2026-11-12T18:45:00-07:00 \
COURTQUEUE_ORGANIZER_CODE=organizer npx next start -p 3124
E2E_PORT=3124 npx playwright test e2e/badminton-demo.spec.ts        # 4 passed
E2E_PORT=3125 npx playwright test e2e/badminton-live25.spec.ts      # 11 passed, 1.5 min
E2E_PORT=3126 E2E_ISOLATED_CLUB=1 npx playwright test e2e/badminton-eligibility.spec.ts  # 4 passed
```

`badminton-game-night.spec.ts` and `clubhouse.spec.ts` set their own clock
(`2026-11-11T20:18:00-07:00`, a Wednesday before Thursday's night) and say so
in their headers. Sign-up has asked for an email since the live launch (M757);
a spec that registers through the API sends one.

**Conference** — a conference is purged 30 days after it ends
(`RETENTION_DAYS`), on the next read. The three conference specs therefore
date theirs next year; a fixed day in the past gives "There's nothing at this
address" straight after _Create it_, which is what the suite showed on
2026-12-02 until mission 1366 traced it. `conference.spec.ts` passes on the
product shape above. Arrivals never opens on a memory store outside `next dev`
(`arrivalsEnabled`), so `conference-arrivals.spec.ts` and the mobile create
story skip there and say so; run them against a dev server:

```bash
CONFERENCE_STORE=memory CONFERENCE_SECRET=<32+ characters> CONFERENCE_GUEST_ORGANISERS=1 \
ATLAS_API_URL=http://localhost:3123 npx next dev -p 3121
E2E_PORT=3121 npx playwright test e2e/conference-mobile.spec.ts e2e/conference-arrivals.spec.ts  # 3 passed
```

## Known baseline

Three keys fail on every shape and are recorded, not fixed here:
`core-loop.spec.ts:26` and `october.spec.ts:554/570` (since October).
`release-navigation.spec.ts:44` has flaked once on `elementFromPoint`.

Full runs rewrite screenshots under `docs/product/**/screenshots/`; restore
the ones you did not mean to change before committing.

## A server on a chosen day

Specs over a dated fixture on a page that reads the real clock (Christmas)
pass only while the fixture's dates are ahead. `e2e/support/fake-clock.mjs`
starts a test server's clock at `FAKE_NOW`; the spec sets the browser's to
match from `E2E_CLOCK` and is skipped without it (M1898):

```bash
node scripts/silverstar/village-mock.mjs 3125
FAKE_NOW=2026-12-01T12:00:00-07:00 NODE_OPTIONS="--import $PWD/e2e/support/fake-clock.mjs" \
ATLAS_API_URL=http://127.0.0.1:3125 npx next start -p 3122
E2E_VILLAGE=1 E2E_CLOCK=2026-12-01T12:00:00-07:00 E2E_PORT=3122 \
  npx playwright test e2e/silverstar-food-m1263.spec.ts        # 1 passed
```
