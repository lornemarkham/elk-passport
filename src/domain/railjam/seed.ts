import {
  addJudge,
  advance,
  buildHeats,
  checkIn,
  makeFinals,
  publish,
  setStatus,
  startHeat,
  createFromTemplate,
  type Out,
} from "./operations";
import {
  addVolunteer,
  approveWaiver,
  manage,
  mgmtOf,
  markReminderSent,
  recordPayment,
  register,
  reminderPlan,
  rsvpSpectator,
  setCapacity,
  setFee,
  setNeeds,
  setPolicies,
  setWaiverText,
  submitFeedback,
  waiveFee,
} from "./manage";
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
/** M2283: the sample event names itself a demo in its title, not only in the banner. */
export const DEMO_TITLE = "SilverStar Rail Jam — demo";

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

/** Link an already-seated judge to their volunteer record. */
const seatAsJudgeById = (
  e: RailEvent,
  volunteerId: string,
  judgeId: string,
): Out => ({
  ok: true,
  event: {
    ...e,
    mgmt: {
      ...e.mgmt!,
      volunteers: e.mgmt!.volunteers.map((v) =>
        v.id === volunteerId ? { ...v, judgeId } : v,
      ),
    },
  },
});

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

const DEMO_WAIVER =
  "DEMONSTRATION WAIVER, FICTIONAL. This stands in for the resort's own waiver so the sign-up flow can be shown. It is not legal text and nobody should sign it for a real event. Real wording comes from the resort and whoever insures the event.";

/** Fictional ages by division, so the age rules and guardian consent have something to do. */
const ageFor = (d: string, i: number) =>
  d === "groms"
    ? 9 + (i % 5)
    : d === "open"
      ? 15 + ((i * 3) % 14)
      : 17 + ((i * 5) % 15);
const birthFor = (age: number) => `${2027 - age - 1}-06-15`;
const first = (n: string) =>
  n
    .split(/\s+/)[0]!
    .toLowerCase()
    .replace(/[^a-z]/g, "");

/** Extra riders who find a full division: the waitlist the demo shows. */
const WAITLIST = [
  { n: "Indigo Pryce", s: "snowboard" as Sport, town: "Vernon" },
  { n: "Marlo Fenwick", s: "ski" as Sport, town: "Lumby" },
  { n: "Sasha Tolliver", s: "snowboard" as Sport, town: "Kelowna" },
];

function registered(
  id: string,
  title: string,
  riders: typeof ROSTER,
  salt: string,
  status: "registration" | "setup",
  stage: DemoStage | "previous" = "finished",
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
  const early = stage === "before";
  e = must(manage(e, "Demo organizer", iso(-595)));
  e = must(setPolicies(e, { contactEmail: "events@demo.invalid" }, iso(-595)));
  e = must(
    setFee(
      e,
      {
        cents: 2500,
        currency: "CAD",
        howToPay:
          "Demonstration: e-transfer to the organizer. Passport collects no money.",
        refundPolicy:
          "Full refund up to a week before; half after that; none on the day.",
        fullRefundUntil: "2027-02-06",
        refundPercentAfter: 50,
      },
      iso(-595),
    ),
  );
  const count = (d: string) => riders.filter((r) => r.d === d).length;
  e = must(
    setCapacity(
      e,
      early ? 30 : null,
      early
        ? {
            groms: count("groms") + 2,
            open: count("open") + 5,
            pro: count("pro"),
          }
        : {},
      iso(-594),
    ),
  );
  e = must(setWaiverText(e, DEMO_WAIVER, iso(-593)));
  e = must(approveWaiver(e, "Demo organizer", iso(-592)));
  e = must(
    setNeeds(
      e,
      [
        { role: "judge", count: 4 },
        { role: "check-in", count: 2 },
        { role: "first-aid", count: 1 },
        { role: "announcer", count: 1 },
        { role: "feature-crew", count: 2 },
      ],
      iso(-592),
    ),
  );
  JUDGES.forEach((n, i) => {
    e = must(
      addVolunteer(
        e,
        {
          name: n,
          role: "judge",
          shift: "12:00 to 16:00",
          status: "confirmed",
          contact: "judge@demo.invalid",
        },
        `v-j${i + 1}`,
        iso(-591),
      ),
    );
    e = must(addJudge(e, n, `j${i + 1}`, iso(-590)));
    e = must(seatAsJudgeById(e, `v-j${i + 1}`, `j${i + 1}`));
  });
  const crew: [
    string,
    "check-in" | "announcer" | "feature-crew" | "first-aid",
    "confirmed" | "invited",
  ][] = [
    ["Demo Desk One", "check-in", "confirmed"],
    ["Demo Desk Two", "check-in", early ? "invited" : "confirmed"],
    ["Demo Announcer", "announcer", "confirmed"],
    ["Demo Crew One", "feature-crew", "confirmed"],
    ["Demo Crew Two", "feature-crew", early ? "invited" : "confirmed"],
  ];
  if (!early) crew.push(["Demo Patrol Liaison", "first-aid", "confirmed"]);
  crew.forEach(([n, role, st], i) => {
    e = must(
      addVolunteer(
        e,
        {
          name: n,
          role,
          shift: "11:30 to 16:30",
          status: st,
          contact: "volunteer@demo.invalid",
        },
        `v-c${i}`,
        iso(-589),
      ),
    );
  });
  e = {
    ...e,
    sponsors: SPONSORS.map((sp, i) => ({
      ...sp,
      confirmed: false,
      stage: i === 0 ? ("pitched" as const) : ("prospect" as const),
      valueCents: i === 0 ? 150000 : i === 1 ? 75000 : 25000,
      contact: "sponsor@demo.invalid",
      deliverables:
        i === 0
          ? "Logo on the banner and the live page; podium mention"
          : "Name on the live page",
      delivered: false,
    })),
  };
  // registration opens before anyone signs up (M2283: the sample event in
  // setup turns riders away, like a real one)
  if (status === "registration")
    e = must(setStatus(e, "registration", iso(-501)));
  const reg = (
    n: string,
    s: Sport,
    d: string,
    i: number,
    town: string,
    bio: string | undefined,
    pend: "none" | "waiver" | "guardian",
    rid: string,
  ) => {
    const age = ageFor(d, i);
    const minor = age < 18;
    const fn = first(n);
    e = must(
      register(
        e,
        {
          name: n,
          sport: s,
          divisionId: d,
          birthDate: birthFor(age),
          hometown: town,
          bio,
          contact: `${fn}@demo.invalid`,
          signedName: pend === "waiver" ? undefined : n,
          guardian:
            minor && pend !== "guardian"
              ? {
                  name: `${n.split(/\s+/).pop()} (fictional guardian)`,
                  relationship: "Parent",
                  contact: `${fn}-family@demo.invalid`,
                  signedName: `${n.split(/\s+/).pop()} (fictional guardian)`,
                }
              : undefined,
          demo: true,
        },
        rid,
        iso(-500 + i),
        { today: "2027-02-01", desk: pend !== "none" },
      ),
    );
    if (e.riders.find((r) => r.id === rid)!.status === "waitlisted") return;
    // money: most have paid; the early demo has some who haven't, one waived
    if (early && i % 5 === 3) return;
    if (i % 11 === 4)
      e = must(waiveFee(e, rid, "Volunteer family (demo)", iso(-480 + i)));
    else
      e = must(
        recordPayment(e, rid, { note: "E-transfer (demo)" }, iso(-480 + i)),
      );
  };
  riders.forEach((r, i) => {
    const pend = early
      ? i === 5 || i === 13
        ? "waiver"
        : i === 2
          ? "guardian"
          : "none"
      : "none";
    reg(r.n, r.s, r.d, i, r.town, r.bio, pend, `r${i + 1}-${salt}`);
  });
  if (early)
    WAITLIST.forEach((w, i) =>
      reg(
        w.n,
        w.s,
        "pro",
        riders.length + i,
        w.town,
        "Fictional. On the waitlist.",
        "none",
        `w${i + 1}-${salt}`,
      ),
    );
  if (stage !== "previous") {
    [3, 2, 4].forEach((n) => {
      e = must(
        rsvpSpectator(e, { name: "Fictional", party: n }, `s${n}`, iso(-300)),
      );
    });
  }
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
    "SilverStar Rail Jam #1 — demo",
    roster,
    "p",
    "registration",
    "previous",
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

/** After the event: the reminders that went out, and what people said. Fictional. */
function afterEvent(e: RailEvent): RailEvent {
  let x = e;
  for (const key of ["confirmation", "week-before", "day-before"]) {
    const r = reminderPlan(x, x.date).find((p) => p.key === key);
    if (r)
      x = must(markReminderSent(x, r, "Demo organizer", `m-${key}`, iso(-200)));
  }
  const fb: [
    "rider" | "spectator" | "parent" | "volunteer",
    1 | 2 | 3 | 4 | 5,
    boolean,
    string?,
    string?,
  ][] = [
    ["rider", 5, true, "Judges were fair and explained the scores."],
    ["rider", 5, true, "Loved the rail line-up."],
    ["rider", 4, true, undefined, "Start the groms a bit earlier."],
    ["parent", 5, true, "My kid felt looked after."],
    ["parent", 4, true, undefined, "More seating near the feature."],
    ["spectator", 5, true, "Easy to follow on my phone."],
    ["spectator", 3, false, undefined, "Needed a PA for announcements."],
    ["volunteer", 4, true, "Clear roles, good briefing."],
  ];
  fb.forEach(([who, rating, wouldReturn, liked, better], i) => {
    x = must(
      submitFeedback(
        x,
        { who, rating, wouldReturn, liked, better },
        `fb${i}`,
        iso(-100 + i),
      ),
    );
  });
  return x;
}

/** The main demonstration, at one of three moments. */
export function seedDemo(stage: DemoStage, at?: number): Built {
  base = at ?? DEFAULT_BASE;
  if (stage === "start") {
    const e = registered(DEMO_ID, DEMO_TITLE, [], "m", "setup", "start");
    return { event: e, log: [] };
  }
  if (stage === "before") {
    const e = registered(
      DEMO_ID,
      DEMO_TITLE,
      ROSTER,
      "m",
      "registration",
      "before",
    );
    return { event: e, log: [] };
  }
  let b: Built = {
    event: liveEvent(
      registered(DEMO_ID, DEMO_TITLE, ROSTER, "m", "registration", stage),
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
    event: afterEvent(
      highlightsFor(
        must(publish(b.event, b.log, "Demo organizer", iso(minute + 5))),
        b.log,
      ),
    ),
  };
}

// ------------------------------------------------ walk-through helpers (M2283)

/**
 * Eight fictional Open-division riders for the coordinator walk-through, all
 * adults with the waiver signed and the fee recorded, so registering,
 * checking in and building heats each take one tap. Registered through the
 * real `register` operation, so registration has to be open first.
 */
const SAMPLE_RIDERS: { n: string; s: Sport; town: string }[] = [
  { n: "Aspen Lowry", s: "snowboard", town: "Vernon" },
  { n: "Remy Castellane", s: "ski", town: "Armstrong" },
  { n: "Kit Okafor", s: "snowboard", town: "Lumby" },
  { n: "Noor Halvorsen", s: "ski", town: "Coldstream" },
  { n: "Ezra Tamblyn", s: "snowboard", town: "Enderby" },
  { n: "Wynn Delacroix", s: "ski", town: "Vernon" },
  { n: "Sol Brightwater", s: "snowboard", town: "Salmon Arm" },
  { n: "Ira Quennell", s: "ski", town: "Kelowna" },
];

export function addSampleRiders(e: RailEvent, nowMs: number): Out {
  if (!e.demo)
    return { ok: false, error: "Sample riders are for the demo event only." };
  if (e.status === "setup")
    return { ok: false, error: "Open registration first (step 2)." };
  const division = e.divisions.find((d) => d.id === "open") ?? e.divisions[0];
  if (!division) return { ok: false, error: "Add a division first." };
  const fresh = SAMPLE_RIDERS.filter(
    (x) => !e.riders.some((r) => r.name === x.n),
  );
  if (fresh.length === 0)
    return { ok: false, error: "The sample riders are already registered." };
  let x = e;
  const at = (i: number) => new Date(nowMs + i * 1000).toISOString();
  const today = new Date(nowMs).toISOString().slice(0, 10);
  for (const [i, r] of fresh.entries()) {
    const id = `sample-${first(r.n)}`;
    const out = register(
      x,
      {
        name: r.n,
        sport: r.s,
        divisionId: division.id,
        birthDate: birthFor(21 + ((i * 3) % 12)),
        hometown: r.town,
        bio: "Fictional. A sample rider for the walk-through.",
        contact: `${first(r.n)}@demo.invalid`,
        signedName: r.n,
        demo: true,
      },
      id,
      at(i),
      { today, desk: true },
    );
    if (!out.ok) return out;
    x = out.event;
    if (x.riders.find((y) => y.id === id)?.status === "waitlisted") continue;
    if (mgmtFee(x) > 0) {
      const paid = recordPayment(x, id, { note: "E-transfer (demo)" }, at(i));
      if (paid.ok) x = paid.event;
    }
  }
  return { ok: true, event: x };
}

const mgmtFee = (e: RailEvent) => mgmtOf(e).fee.cents;

/**
 * The sample judges finish the running heat: every judge who hasn't scored
 * the rider on the feature does, then the heat steps on, until it is done.
 * Stands in for four phones at the bottom of the rail; labelled as such.
 */
export function finishHeatWithSamples(
  b: Built,
  nowMs: number,
  salt: string,
): { ok: true; built: Built } | { ok: false; error: string } {
  let cur = b;
  const h0 = cur.event.heats.find((h) => h.status === "running");
  if (!h0) return { ok: false, error: "No heat is running. Start one first." };
  let i = 0;
  for (let guard = 0; guard < 200; guard++) {
    const h = cur.event.heats.find((x) => x.id === h0.id)!;
    if (h.status !== "running") break;
    const riderId = h.riderIds[h.pos]!;
    const rider = cur.event.riders.find((r) => r.id === riderId)!;
    const log = [...cur.log];
    for (const jid of h.judgeIds) {
      if (
        log.some(
          (s) =>
            s.heatId === h.id &&
            s.riderId === riderId &&
            s.run === h.run &&
            s.judgeId === jid,
        )
      )
        continue;
      const judge = cur.event.judges.find((j) => j.id === jid);
      if (!judge) continue;
      const m = makeEntry(cur.event, {
        opId: `sample-${salt}-${h.id}-${riderId}-${h.run}-${jid}`,
        heatId: h.id,
        riderId,
        run: h.run,
        judgeId: jid,
        marks: marksFor(cur.event, rider.name, h.run, judge.name, salt),
        at: new Date(nowMs + i++ * 100).toISOString(),
        deviceId: "sample-judges",
      });
      if (!m.ok) return { ok: false, error: m.error };
      log.push(m.entry);
    }
    const adv = advance(
      cur.event,
      h.id,
      new Date(nowMs + i * 100).toISOString(),
    );
    if (!adv.ok) return { ok: false, error: adv.error };
    cur = { event: adv.event, log };
  }
  return { ok: true, built: cur };
}
