import {
  addJudge,
  advance,
  buildHeats,
  checkIn,
  makeFinals,
  publish,
  registerRider,
  setStatus,
  startHeat,
  createFromTemplate,
  type Out,
} from "./operations";
import { makeEntry } from "./sync";
import {
  TEMPLATES,
  type DemoStage,
  type RailEvent,
  type ScoreEntry,
  type Sport,
} from "./types";

/**
 * **The SilverStar Rail Jam demonstration.** A complete, deterministic event
 * made of fictional riders, fictional judges and placeholder sponsors, built by
 * running the real operations (register, check in, build heats, start, score,
 * advance, final, publish), so the seed can never show a state the product
 * could not reach.
 *
 * It is not an announcement. SilverStar Mountain Resort has not agreed to host
 * it, the date is a placeholder, and every page that shows it says so.
 */

export const DEMO_ID = "silverstar-demo";
export const DEMO_PREVIOUS_ID = "silverstar-demo-1";
export const DEMO_SERIES = "silverstar-rail-series-2026-27";

const ROSTER: {
  n: string;
  s: Sport;
  d: "groms" | "open" | "pro";
  town: string;
  bio: string;
}[] = [
  {
    n: "Juniper Vale",
    s: "ski",
    d: "groms",
    town: "Vernon",
    bio: "Fictional. Learned on the bunny hill, never left the park.",
  },
  {
    n: "Pip Marlowe",
    s: "snowboard",
    d: "groms",
    town: "Lumby",
    bio: "Fictional. Boxes first, everything else later.",
  },
  {
    n: "Tobin Reed",
    s: "snowboard",
    d: "groms",
    town: "Coldstream",
    bio: "Fictional. Rides with a cousin who films everything.",
  },
  {
    n: "Wren Okafor",
    s: "ski",
    d: "groms",
    town: "Armstrong",
    bio: "Fictional. Two seasons of rail club.",
  },
  {
    n: "Sunny Halloran",
    s: "snowboard",
    d: "groms",
    town: "Vernon",
    bio: "Fictional. Here for the sponsor stickers.",
  },
  {
    n: "Mika Lindqvist",
    s: "ski",
    d: "groms",
    town: "Enderby",
    bio: "Fictional. Switch everything.",
  },
  {
    n: "Rowan Castellan",
    s: "snowboard",
    d: "open",
    town: "Kelowna",
    bio: "Fictional. Park crew by day, jam regular by weekend.",
  },
  {
    n: "Dani Fairweather",
    s: "ski",
    d: "open",
    town: "Vernon",
    bio: "Fictional. Rails are the whole personality.",
  },
  {
    n: "Kit Alderney",
    s: "snowboard",
    d: "open",
    town: "Salmon Arm",
    bio: "Fictional. Pressing is a lifestyle.",
  },
  {
    n: "Ash Brennagh",
    s: "ski",
    d: "open",
    town: "Kamloops",
    bio: "Fictional. Came for the free hot chocolate.",
  },
  {
    n: "Lou Takahashi-Reyes",
    s: "snowboard",
    d: "open",
    town: "Vernon",
    bio: "Fictional. Third rail jam, first time not nervous.",
  },
  {
    n: "Bryn Ostrander",
    s: "ski",
    d: "open",
    town: "Lake Country",
    bio: "Fictional. Bring-a-friend champion.",
  },
  {
    n: "Cass Whitlow",
    s: "snowboard",
    d: "open",
    town: "Vernon",
    bio: "Fictional. Long-time local, short-time competitor.",
  },
  {
    n: "Jun Abernathy",
    s: "ski",
    d: "open",
    town: "Oyama",
    bio: "Fictional. Started on a dare.",
  },
  {
    n: "Remy Duquette",
    s: "snowboard",
    d: "open",
    town: "Penticton",
    bio: "Fictional. Rides like the rail owes them money.",
  },
  {
    n: "Sage Winterbourne",
    s: "ski",
    d: "open",
    town: "Vernon",
    bio: "Fictional. Coaches the groms.",
  },
  {
    n: "Frankie Oyelaran",
    s: "snowboard",
    d: "open",
    town: "Kelowna",
    bio: "Fictional. Always the last to leave the park.",
  },
  {
    n: "Nico Valdemar",
    s: "ski",
    d: "open",
    town: "Vernon",
    bio: "Fictional. Sticker collector.",
  },
  {
    n: "Ember Kowalczyk",
    s: "snowboard",
    d: "pro",
    town: "Vernon",
    bio: "Fictional. Eight seasons in the park.",
  },
  {
    n: "Quill Anderhalt",
    s: "ski",
    d: "pro",
    town: "Revelstoke",
    bio: "Fictional. Rotations for breakfast.",
  },
  {
    n: "Dex Moriarty-Lund",
    s: "snowboard",
    d: "pro",
    town: "Whistler",
    bio: "Fictional. Travels for jams.",
  },
  {
    n: "Skye Pemberton",
    s: "ski",
    d: "pro",
    town: "Vernon",
    bio: "Fictional. Local legend, mostly in their own telling.",
  },
  {
    n: "Rue Calloway",
    s: "snowboard",
    d: "pro",
    town: "Kelowna",
    bio: "Fictional. Smooth is the whole plan.",
  },
  {
    n: "Orla Brightwater",
    s: "ski",
    d: "pro",
    town: "Vernon",
    bio: "Fictional. Two-time demonstration champion.",
  },
  {
    n: "Finn Hartigan-Cole",
    s: "snowboard",
    d: "pro",
    town: "Nelson",
    bio: "Fictional. Rides everything switch.",
  },
  {
    n: "Zadie Morrow",
    s: "ski",
    d: "pro",
    town: "Vernon",
    bio: "Fictional. Quiet until the final run.",
  },
  {
    n: "Hollis Granger",
    s: "snowboard",
    d: "pro",
    town: "Vernon",
    bio: "Fictional. Judge's nightmare, crowd's favourite.",
  },
];

const JUDGES = [
  "Demo Judge Ash",
  "Demo Judge Birch",
  "Demo Judge Cedar",
  "Demo Judge Dune",
];

const SPONSORS = [
  {
    id: "sp-title",
    name: "Title sponsor: your brand here",
    tier: "title" as const,
    line: "Placeholder. Shown on every screen of a real event once a sponsor confirms.",
  },
  {
    id: "sp-present",
    name: "Presenting sponsor: your brand here",
    tier: "presenting" as const,
    line: "Placeholder. Named on the heat screen and the results.",
  },
  {
    id: "sp-comm",
    name: "Community partner: your brand here",
    tier: "community" as const,
    line: "Placeholder. A local shop or club.",
  },
];

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++)
    h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967295;
}

const must = (o: Out): RailEvent => {
  if (!o.ok) throw new Error(`seed: ${o.error}`);
  return o.event;
};

/**
 * Seeded stamps count from a base instant: a fixed one for tests, or "a little
 * while ago" when the browser seeds, so a judge's new scores sort after them.
 */
const DEFAULT_BASE = Date.UTC(2027, 1, 13, 20, 0, 0);
let base = DEFAULT_BASE;
const iso = (min: number) => new Date(base + min * 60_000).toISOString();

/** A judge's marks for one run: a rider's skill, the run, a judge's taste. */
export function marksFor(
  e: RailEvent,
  riderName: string,
  run: number,
  judge: string,
  salt: string,
) {
  const skill = hash(`skill|${riderName}|${salt}`);
  const form = hash(`form|${riderName}|${run}|${salt}`);
  const marks: Record<string, number> = {};
  for (const c of e.criteria) {
    const taste = hash(`${judge}|${c.id}|${riderName}|${run}|${salt}`) - 0.5;
    const raw = 4 + skill * 4 + (form - 0.4) * 1.6 + taste * 1.2;
    marks[c.id] = Math.min(10, Math.max(2, Math.round(raw * 2) / 2));
  }
  return marks;
}

interface Built {
  event: RailEvent;
  log: ScoreEntry[];
}

/** Score the rider now on the feature (every judge) and, optionally, step on. */
function scoreNow(
  b: Built,
  heatId: string,
  salt: string,
  minute: number,
  onlyJudges?: number,
): Built {
  const h = b.event.heats.find((x) => x.id === heatId)!;
  const riderId = h.riderIds[h.pos]!;
  const rider = b.event.riders.find((r) => r.id === riderId)!;
  const log = [...b.log];
  h.judgeIds.slice(0, onlyJudges ?? h.judgeIds.length).forEach((jid, i) => {
    const judge = b.event.judges.find((j) => j.id === jid)!;
    const m = makeEntry(b.event, {
      opId: `seed-${salt}-${heatId}-${riderId}-${h.run}-${jid}`,
      heatId,
      riderId,
      run: h.run,
      judgeId: jid,
      marks: marksFor(b.event, rider.name, h.run, judge.name, salt),
      at: iso(minute + i * 0.1),
      deviceId: "seed",
    });
    if (!m.ok) throw new Error(`seed score: ${m.error}`);
    log.push(m.entry);
  });
  return { event: b.event, log };
}

/** Run a heat to the end, or stop after `stopAfter` rider-runs, leaving it running. */
function runHeat(
  b: Built,
  heatId: string,
  salt: string,
  minute: number,
  stopAfter?: number,
  partial?: number,
): { b: Built; minute: number } {
  let cur = {
    event: must(startHeat(b.event, heatId, iso(minute))),
    log: b.log,
  };
  let n = 0;
  for (;;) {
    const h = cur.event.heats.find((x) => x.id === heatId)!;
    if (h.status !== "running") break;
    if (stopAfter !== undefined && n === stopAfter) {
      if (partial) cur = scoreNow(cur, heatId, salt, minute, partial);
      break;
    }
    cur = scoreNow(cur, heatId, salt, minute);
    cur = {
      event: must(advance(cur.event, heatId, iso(minute))),
      log: cur.log,
    };
    n++;
    minute += 1;
  }
  return { b: cur, minute: minute + 2 };
}

function registered(
  id: string,
  title: string,
  riders: typeof ROSTER,
  salt: string,
  status: "registration",
): RailEvent {
  let e = must(
    createFromTemplate({
      id,
      resortId: "silverstar",
      title,
      date: "2027-02-13",
      startTime: "13:00",
      venue: "Terrain park rail feature chosen by the resort",
      template: TEMPLATES[0]!,
      now: iso(-600),
    }),
  );
  e = {
    ...e,
    series: DEMO_SERIES,
    demo: true,
    blurb:
      "A demonstration of the whole event: fictional riders, fictional judges, placeholder sponsors. SilverStar has not agreed to host this and no date is announced.",
  };
  JUDGES.forEach((n, i) => (e = must(addJudge(e, n, `j${i + 1}`, iso(-590)))));
  e = { ...e, sponsors: SPONSORS.map((s) => ({ ...s, confirmed: false })) };
  riders.forEach((r, i) => {
    e = must(
      registerRider(
        e,
        {
          name: r.n,
          sport: r.s,
          divisionId: r.d,
          hometown: r.town,
          bio: r.bio,
          waiverAccepted: true,
          demo: true,
        },
        `r${i + 1}-${salt}`,
        iso(-500 + i),
      ),
    );
  });
  return must(setStatus(e, status, iso(-400)));
}

/** Check in everyone but `skip` riders, build heats, go live. */
function liveEvent(e: RailEvent, skip: number): RailEvent {
  const toCheck = e.riders.slice(0, e.riders.length - skip);
  let x = e;
  toCheck.forEach((r, i) => (x = must(checkIn(x, r.id, iso(-60 + i)))));
  x = must(buildHeats(x, { order: "draw", seed: 11 }, iso(-20)));
  return must(setStatus(x, "live", iso(-10)));
}

function highlightsFor(e: RailEvent, log: ScoreEntry[]): RailEvent {
  const titles = [
    "Down-flat-down, clean",
    "Switch 270 on",
    "Rainbow rail, stuck it",
    "Backside 180 out",
    "Cannon rail",
    "Frontside 270 out",
  ];
  const best = new Map<string, number>();
  for (const s of log)
    best.set(s.riderId, Math.max(best.get(s.riderId) ?? 0, s.total));
  const top = [...best.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  return {
    ...e,
    highlights: top.map(([riderId], i) => ({
      id: `hl${i + 1}`,
      riderId,
      title: titles[i % titles.length]!,
      hue: (i * 57 + 205) % 360,
      placeholder: true,
    })),
  };
}

export function seedPrevious(at?: number): Built {
  base = at ?? DEFAULT_BASE;
  const roster = ROSTER.filter((_, i) => i % 2 === 0 || i > 16);
  let e = registered(
    DEMO_PREVIOUS_ID,
    "SilverStar Rail Jam #1: Demonstration",
    roster,
    "p",
    "registration",
  );
  e = { ...e, date: "2027-01-16" };
  e = liveEvent(e, 0);
  let b: Built = { event: e, log: [] };
  let minute = 0;
  for (const h of b.event.heats)
    ({ b, minute } = runHeat(b, h.id, "p", minute));
  b = { ...b, event: must(makeFinals(b.event, b.log, iso(minute))) };
  for (const h of b.event.heats.filter((x) => x.round === "final"))
    ({ b, minute } = runHeat(b, h.id, "p", minute));
  b = {
    ...b,
    event: highlightsFor(
      must(publish(b.event, b.log, "Demo organizer", iso(minute + 5))),
      b.log,
    ),
  };
  return b;
}

/** The main demonstration, at one of three moments. */
export function seedDemo(stage: DemoStage, at?: number): Built {
  base = at ?? DEFAULT_BASE;
  if (stage === "before") {
    const e = registered(
      DEMO_ID,
      "SilverStar Rail Jam: Demonstration",
      ROSTER,
      "m",
      "registration",
    );
    return { event: e, log: [] };
  }
  let b: Built = {
    event: liveEvent(
      registered(
        DEMO_ID,
        "SilverStar Rail Jam: Demonstration",
        ROSTER,
        "m",
        "registration",
      ),
      stage === "live" ? 2 : 0,
    ),
    log: [],
  };
  let minute = 0;
  const heats = b.event.heats;
  if (stage === "live") {
    // finish the first half of qualifying; stop mid-run in the next heat
    const stopIndex = Math.max(1, Math.floor(heats.length / 2));
    heats.forEach((h, i) => {
      if (i < stopIndex) ({ b, minute } = runHeat(b, h.id, "m", minute));
    });
    const here = heats[stopIndex]!;
    // two riders through run 1, third rider part-scored by two of four judges
    ({ b, minute } = runHeat(b, here.id, "m", minute, 2, 2));
    b = { ...b, event: highlightsFor(b.event, b.log) };
    return b;
  }
  for (const h of heats) ({ b, minute } = runHeat(b, h.id, "m", minute));
  b = { ...b, event: must(makeFinals(b.event, b.log, iso(minute))) };
  for (const h of b.event.heats.filter((x) => x.round === "final"))
    ({ b, minute } = runHeat(b, h.id, "m", minute));
  return {
    ...b,
    event: highlightsFor(
      must(publish(b.event, b.log, "Demo organizer", iso(minute + 5))),
      b.log,
    ),
  };
}
