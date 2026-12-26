import { checkName } from "@/domain/snow/sesh/safety";
import { boards, runningHeat } from "./scoring";
import type {
  AuditLine,
  Heat,
  RailEvent,
  Rider,
  ScoreEntry,
  Sport,
  Template,
} from "./types";

/**
 * Organizer operations on one event: each takes an event and returns the next
 * one, or a sentence saying why not. No screen edits an event any other way.
 */
export type Out = { ok: true; event: RailEvent } | { ok: false; error: string };

const ok = (event: RailEvent): Out => ({ ok: true, event });
const no = (error: string): Out => ({ ok: false, error });

export const audit = (
  e: RailEvent,
  who: string,
  what: string,
  at: string,
): RailEvent => ({
  ...e,
  audit: [...e.audit, { at, who, what } satisfies AuditLine].slice(-200),
});

export function createFromTemplate(a: {
  id: string;
  resortId: string;
  title: string;
  date: string;
  startTime?: string;
  venue?: string;
  template: Template;
  now: string;
}): Out {
  const title = a.title.trim();
  if (title.length < 3)
    return no("Give the event a name of at least three letters.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(a.date)) return no("Pick the date.");
  const e: RailEvent = {
    id: a.id,
    resortId: a.resortId,
    title,
    blurb: a.template.blurb,
    date: a.date,
    startTime: a.startTime || "13:00",
    venue: a.venue?.trim() || "Terrain park feature chosen by the resort",
    templateId: a.template.id,
    season: seasonOf(a.date),
    status: "setup",
    divisions: a.template.divisions,
    criteria: a.template.criteria,
    runs: a.template.runs,
    scoring: a.template.scoring,
    heatSize: a.template.heatSize,
    heatMinutes: a.template.heatMinutes,
    finalCut: a.template.finalCut,
    judges: [],
    riders: [],
    heats: [],
    sponsors: [],
    highlights: [],
    resultsPublished: false,
    audit: [],
    demo: false,
  };
  return ok(audit(e, "Organizer", `Created from "${a.template.name}"`, a.now));
}

export function seasonOf(date: string): string {
  const y = Number(date.slice(0, 4));
  const m = Number(date.slice(5, 7));
  const start = m >= 7 ? y : y - 1;
  return `${start}-${String(start + 1).slice(2)}`;
}

export function toTemplate(e: RailEvent, id: string, name: string): Template {
  return {
    id,
    name,
    blurb: e.blurb,
    divisions: e.divisions,
    criteria: e.criteria,
    runs: e.runs,
    scoring: e.scoring,
    heatSize: e.heatSize,
    heatMinutes: e.heatMinutes,
    finalCut: e.finalCut,
    custom: true,
  };
}

// ------------------------------------------------------------ settings

export function setStatus(
  e: RailEvent,
  status: RailEvent["status"],
  now: string,
): Out {
  if (status === e.status) return ok(e);
  if (status === "registration" && e.divisions.length === 0)
    return no("Add at least one division first.");
  if (status === "live") {
    if (e.judges.length === 0)
      return no("Assign at least one judge before going live.");
    if (e.heats.length === 0) return no("Build the heats before going live.");
  }
  if (status === "complete" && runningHeat(e.heats))
    return no("A heat is still running. Finish it first.");
  return ok(
    audit({ ...e, status }, "Organizer", `Event status: ${status}`, now),
  );
}

export function addJudge(
  e: RailEvent,
  name: string,
  id: string,
  now: string,
): Out {
  const n = name.trim();
  const c = checkName(n);
  if (!c.ok) return no(c.reason);
  if (e.judges.some((j) => j.name.toLowerCase() === n.toLowerCase()))
    return no("That judge is already on the panel.");
  const judges = [...e.judges, { id, name: n }];
  // a judge added before heats exist is on every panel; after, only if asked
  return ok(audit({ ...e, judges }, "Organizer", `Judge added: ${n}`, now));
}

export function removeJudge(e: RailEvent, id: string, now: string): Out {
  if (e.heats.some((h) => h.judgeIds.includes(id) && h.status !== "scheduled"))
    return no(
      "That judge has scored a heat already. Their marks stay on the record.",
    );
  return ok(
    audit(
      {
        ...e,
        judges: e.judges.filter((j) => j.id !== id),
        heats: e.heats.map((h) => ({
          ...h,
          judgeIds: h.judgeIds.filter((x) => x !== id),
        })),
      },
      "Organizer",
      "Judge removed",
      now,
    ),
  );
}

export function assignJudges(
  e: RailEvent,
  heatId: string,
  judgeIds: readonly string[],
  now: string,
): Out {
  const h = e.heats.find((x) => x.id === heatId);
  if (!h) return no("No such heat.");
  if (h.status !== "scheduled")
    return no("The panel can't change once a heat has started.");
  if (judgeIds.length === 0) return no("A heat needs at least one judge.");
  if (judgeIds.some((j) => !e.judges.some((x) => x.id === j)))
    return no("Unknown judge.");
  return ok(
    audit(
      {
        ...e,
        heats: e.heats.map((x) => (x.id === heatId ? { ...x, judgeIds } : x)),
      },
      "Organizer",
      `${h.name}: panel set to ${judgeIds.length}`,
      now,
    ),
  );
}

export function setCriteria(
  e: RailEvent,
  criteria: RailEvent["criteria"],
  now: string,
): Out {
  if (criteria.length === 0) return no("Judges need at least one criterion.");
  if (criteria.some((c) => !c.label.trim()))
    return no("Every criterion needs a name.");
  if (criteria.some((c) => !(c.weight > 0)))
    return no("Weights must be above zero.");
  if (e.heats.some((h) => h.status !== "scheduled"))
    return no(
      "Criteria are locked once scoring has started; earlier scores keep the marks they were given.",
    );
  return ok(
    audit({ ...e, criteria }, "Organizer", "Judging criteria changed", now),
  );
}

// ------------------------------------------------------------ riders

export interface RiderDraft {
  readonly name: string;
  readonly sport: Sport;
  readonly divisionId: string;
  readonly hometown?: string;
  readonly bio?: string;
  readonly contact?: string;
  readonly waiverAccepted: boolean;
  readonly demo?: boolean;
}

export function registerRider(
  e: RailEvent,
  d: RiderDraft,
  id: string,
  now: string,
): Out {
  if (e.status === "complete")
    return no("Registration is closed: the event is finished.");
  const c = checkName(d.name);
  if (!c.ok) return no(c.reason);
  if (!e.divisions.some((x) => x.id === d.divisionId))
    return no("Pick a division.");
  if (d.sport !== "ski" && d.sport !== "snowboard")
    return no("Ski or snowboard?");
  if (!d.waiverAccepted) return no("Accept the waiver to register.");
  const name = d.name.trim();
  if (
    e.riders.some(
      (r) =>
        r.status !== "withdrawn" &&
        r.name.toLowerCase() === name.toLowerCase() &&
        r.sport === d.sport,
    )
  )
    return no("You're already registered.");
  const bib = e.riders.reduce((m, r) => Math.max(m, r.bib), 0) + 1;
  const rider: Rider = {
    id,
    name,
    sport: d.sport,
    divisionId: d.divisionId,
    bib,
    hometown: d.hometown?.trim() || undefined,
    bio: d.bio?.trim().slice(0, 160) || undefined,
    contact: d.contact?.trim() || undefined,
    waiverAccepted: true,
    status: "registered",
    demo: d.demo,
  };
  return ok(
    audit(
      { ...e, riders: [...e.riders, rider] },
      name,
      `Registered, bib ${bib}`,
      now,
    ),
  );
}

const setRider = (
  e: RailEvent,
  id: string,
  f: (r: Rider) => Rider,
): RailEvent => ({
  ...e,
  riders: e.riders.map((r) => (r.id === id ? f(r) : r)),
});

export function checkIn(
  e: RailEvent,
  riderId: string,
  now: string,
  undo = false,
): Out {
  const r = e.riders.find((x) => x.id === riderId);
  if (!r) return no("No such rider.");
  if (r.status === "withdrawn") return no("That rider has withdrawn.");
  if (undo) {
    if (
      e.heats.some(
        (h) => h.riderIds.includes(riderId) && h.status !== "scheduled",
      )
    )
      return no("They've already ridden a heat.");
    return ok(
      audit(
        setRider(e, riderId, (x) => ({ ...x, status: "registered" })),
        "Organizer",
        `Check-in undone: ${r.name}`,
        now,
      ),
    );
  }
  return ok(
    audit(
      setRider(e, riderId, (x) => ({ ...x, status: "checked-in" })),
      "Organizer",
      `Checked in: ${r.name}`,
      now,
    ),
  );
}

export function withdraw(e: RailEvent, riderId: string, now: string): Out {
  const r = e.riders.find((x) => x.id === riderId);
  if (!r) return no("No such rider.");
  if (
    e.heats.some(
      (h) => h.riderIds.includes(riderId) && h.status !== "scheduled",
    )
  )
    return no("They've started riding. Their scores stay on the record.");
  return ok(
    audit(
      {
        ...setRider(e, riderId, (x) => ({ ...x, status: "withdrawn" })),
        heats: e.heats.map((h) => ({
          ...h,
          riderIds: h.riderIds.filter((x) => x !== riderId),
        })),
      },
      "Organizer",
      `Withdrawn: ${r.name}`,
      now,
    ),
  );
}

/**
 * The organizer corrects a rider's details (M2283): name, sport, hometown,
 * division. The bib stays. A division change is refused once they have
 * started riding, and takes them out of any heat not yet started (the
 * organizer rebuilds or moves them). Written to the audit.
 */
export function editRider(
  e: RailEvent,
  riderId: string,
  p: {
    name?: string;
    sport?: Rider["sport"];
    hometown?: string;
    divisionId?: string;
  },
  now: string,
): Out {
  const r = e.riders.find((x) => x.id === riderId);
  if (!r) return no("No such rider.");
  const name = p.name === undefined ? r.name : p.name.trim();
  if (!name) return no("A rider needs a name.");
  const divisionId = p.divisionId ?? r.divisionId;
  if (!e.divisions.some((d) => d.id === divisionId))
    return no("Pick a division.");
  const moved = divisionId !== r.divisionId;
  if (
    moved &&
    e.heats.some(
      (h) => h.riderIds.includes(riderId) && h.status !== "scheduled",
    )
  )
    return no("They've started riding in their division; it can't change now.");
  const changes: string[] = [];
  if (name !== r.name) changes.push(`name ${r.name} → ${name}`);
  if (p.sport && p.sport !== r.sport) changes.push(`sport → ${p.sport}`);
  if (p.hometown !== undefined && p.hometown.trim() !== (r.hometown ?? ""))
    changes.push(`hometown → ${p.hometown.trim() || "none"}`);
  if (moved)
    changes.push(
      `division → ${e.divisions.find((d) => d.id === divisionId)!.label}`,
    );
  if (changes.length === 0) return ok(e);
  const next = setRider(e, riderId, (x) => ({
    ...x,
    name,
    sport: p.sport ?? x.sport,
    hometown:
      p.hometown === undefined ? x.hometown : p.hometown.trim() || undefined,
    divisionId,
  }));
  return ok(
    audit(
      moved
        ? {
            ...next,
            heats: next.heats.map((h) => ({
              ...h,
              riderIds: h.riderIds.filter((x) => x !== riderId),
            })),
          }
        : next,
      "Organizer",
      `Edited #${r.bib}: ${changes.join(", ")}`,
      now,
    ),
  );
}

// ------------------------------------------------------------- heats

/** A small deterministic shuffle so a "draw" is repeatable and explainable. */
function drawOrder<T>(xs: readonly T[], seed: number): T[] {
  const a = [...xs];
  let s = seed >>> 0 || 1;
  for (let i = a.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/**
 * Build the qualifying heats from everyone who has checked in: per division,
 * even-sized heats of at most `heatSize`, in bib order or a seeded draw. Heats
 * that have not started are replaced; once one has started they are fixed.
 */
export function buildHeats(
  e: RailEvent,
  opts: { order: "bib" | "draw"; seed?: number },
  now: string,
): Out {
  if (e.heats.some((h) => h.status !== "scheduled"))
    return no("Heats have started; they can't be rebuilt.");
  if (e.judges.length === 0) return no("Add the judging panel first.");
  const heats: Heat[] = [];
  let n = 0;
  for (const d of e.divisions) {
    const here = e.riders
      .filter((r) => r.divisionId === d.id && r.status === "checked-in")
      .sort((a, b) => a.bib - b.bib);
    if (here.length === 0) continue;
    const ordered =
      opts.order === "draw"
        ? drawOrder(here, (opts.seed ?? 7) + d.id.length)
        : here;
    const count = Math.ceil(ordered.length / e.heatSize);
    const base = Math.floor(ordered.length / count);
    const extra = ordered.length % count;
    let at = 0;
    for (let i = 0; i < count; i++) {
      const size = base + (i < extra ? 1 : 0);
      n++;
      heats.push({
        id: `h${n}`,
        name: count === 1 ? `${d.label}` : `${d.label}, heat ${i + 1}`,
        round: "qualifying",
        divisionId: d.id,
        riderIds: ordered.slice(at, at + size).map((r) => r.id),
        judgeIds: e.judges.map((j) => j.id),
        status: "scheduled",
        run: 1,
        pos: 0,
      });
      at += size;
    }
  }
  if (heats.length === 0)
    return no("Check riders in first. Heats are built from who is here.");
  return ok(
    audit(
      { ...e, heats },
      "Organizer",
      `Built ${heats.length} heats from ${heats.reduce((a, h) => a + h.riderIds.length, 0)} checked-in riders (${opts.order === "draw" ? "random draw" : "bib order"})`,
      now,
    ),
  );
}

export function moveHeat(
  e: RailEvent,
  heatId: string,
  dir: -1 | 1,
  now: string,
): Out {
  const i = e.heats.findIndex((h) => h.id === heatId);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= e.heats.length) return ok(e);
  if (e.heats[i]!.status !== "scheduled" || e.heats[j]!.status !== "scheduled")
    return no("Only heats that haven't started can move.");
  const heats = [...e.heats];
  [heats[i], heats[j]] = [heats[j]!, heats[i]!];
  return ok(
    audit(
      { ...e, heats },
      "Organizer",
      `Moved ${e.heats[i]!.name} ${dir < 0 ? "earlier" : "later"}`,
      now,
    ),
  );
}

export function moveRider(
  e: RailEvent,
  heatId: string,
  riderId: string,
  dir: -1 | 1,
  now: string,
): Out {
  const h = e.heats.find((x) => x.id === heatId);
  if (!h) return no("No such heat.");
  if (h.status !== "scheduled")
    return no("The running order is fixed once the heat starts.");
  const i = h.riderIds.indexOf(riderId);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= h.riderIds.length) return ok(e);
  const ids = [...h.riderIds];
  [ids[i], ids[j]] = [ids[j]!, ids[i]!];
  return ok(
    audit(
      {
        ...e,
        heats: e.heats.map((x) =>
          x.id === heatId ? { ...x, riderIds: ids } : x,
        ),
      },
      "Organizer",
      `${h.name}: running order changed`,
      now,
    ),
  );
}

export function moveRiderToHeat(
  e: RailEvent,
  riderId: string,
  toHeatId: string,
  now: string,
): Out {
  const from = e.heats.find((h) => h.riderIds.includes(riderId));
  const to = e.heats.find((h) => h.id === toHeatId);
  if (!from || !to) return no("No such heat.");
  if (from.id === to.id) return ok(e);
  if (from.status !== "scheduled" || to.status !== "scheduled")
    return no("Only heats that haven't started can change.");
  if (from.divisionId !== to.divisionId || from.round !== to.round)
    return no("A rider stays in their own division.");
  return ok(
    audit(
      {
        ...e,
        heats: e.heats.map((h) =>
          h.id === from.id
            ? { ...h, riderIds: h.riderIds.filter((x) => x !== riderId) }
            : h.id === to.id
              ? { ...h, riderIds: [...h.riderIds, riderId] }
              : h,
        ),
      },
      "Organizer",
      `Moved a rider from ${from.name} to ${to.name}`,
      now,
    ),
  );
}

/** The posted schedule: each heat's start time, from the event's start. */
export function schedule(
  e: Pick<RailEvent, "heats" | "startTime" | "heatMinutes">,
): { heat: Heat; time: string }[] {
  const [h0, m0] = e.startTime.split(":").map(Number);
  let t = (h0 ?? 13) * 60 + (m0 ?? 0);
  return e.heats.map((heat) => {
    const time = `${String(Math.floor(t / 60) % 24).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
    t += e.heatMinutes;
    return { heat, time };
  });
}

export function startHeat(e: RailEvent, heatId: string, now: string): Out {
  const h = e.heats.find((x) => x.id === heatId);
  if (!h) return no("No such heat.");
  if (runningHeat(e.heats))
    return no("Another heat is running. Finish it first.");
  if (h.status !== "scheduled") return no("That heat has already run.");
  if (h.riderIds.length === 0) return no("That heat has no riders.");
  if (e.status === "setup" || e.status === "registration")
    return no("Take the event live first.");
  return ok(
    audit(
      {
        ...e,
        heats: e.heats.map((x) =>
          x.id === heatId ? { ...x, status: "running", run: 1, pos: 0 } : x,
        ),
      },
      "Organizer",
      `${h.name} started`,
      now,
    ),
  );
}

/** Next rider on the feature; after the last rider the next run; after the last run the heat is done. */
export function advance(e: RailEvent, heatId: string, now: string): Out {
  const h = e.heats.find((x) => x.id === heatId);
  if (!h || h.status !== "running") return no("That heat isn't running.");
  let { run, pos } = h;
  pos++;
  if (pos >= h.riderIds.length) {
    pos = 0;
    run++;
  }
  const done = run > e.runs;
  return ok(
    audit(
      {
        ...e,
        heats: e.heats.map((x) =>
          x.id === heatId
            ? {
                ...x,
                run: done ? e.runs : run,
                pos: done ? h.riderIds.length - 1 : pos,
                status: done ? "done" : "running",
              }
            : x,
        ),
      },
      "Organizer",
      done ? `${h.name} finished` : `${h.name}: run ${run}`,
      now,
    ),
  );
}

export function back(e: RailEvent, heatId: string, now: string): Out {
  const h = e.heats.find((x) => x.id === heatId);
  if (!h || h.status !== "running") return no("That heat isn't running.");
  let { run, pos } = h;
  if (pos > 0) pos--;
  else if (run > 1) {
    run--;
    pos = h.riderIds.length - 1;
  }
  return ok(
    audit(
      {
        ...e,
        heats: e.heats.map((x) => (x.id === heatId ? { ...x, run, pos } : x)),
      },
      "Organizer",
      `${h.name}: stepped back`,
      now,
    ),
  );
}

/** The final: the top `finalCut` in each division, once their qualifying heats are done. */
export function makeFinals(
  e: RailEvent,
  log: readonly ScoreEntry[],
  now: string,
): Out {
  if (e.finalCut <= 0) return no("This format has no final.");
  if (e.heats.some((h) => h.round === "final"))
    return no("The finals are already set.");
  const bs = boards(e, log);
  const finals: Heat[] = [];
  for (const d of e.divisions) {
    const q = e.heats.filter(
      (h) => h.round === "qualifying" && h.divisionId === d.id,
    );
    if (q.length === 0) continue;
    if (q.some((h) => h.status !== "done"))
      return no(`${d.label}: qualifying isn't finished.`);
    const rows = bs.find((b) => b.divisionId === d.id)?.rows ?? [];
    const top = rows
      .slice(0, e.finalCut)
      .map((r) => r.rider.id)
      .reverse();
    // lowest qualifier rides first, the leader last
    if (top.length < 2) continue;
    finals.push({
      id: `f-${d.id}`,
      name: `${d.label}, final`,
      round: "final",
      divisionId: d.id,
      riderIds: top,
      judgeIds: e.judges.map((j) => j.id),
      status: "scheduled",
      run: 1,
      pos: 0,
    });
  }
  if (finals.length === 0) return no("Nobody qualifies yet.");
  return ok(
    audit(
      { ...e, heats: [...e.heats, ...finals] },
      "Organizer",
      `Finals set: ${finals.length}`,
      now,
    ),
  );
}

// ----------------------------------------------------------- results

/** What stands between the event and an official result, in words. */
export function publishIssues(
  e: RailEvent,
  log: readonly ScoreEntry[],
): string[] {
  const out: string[] = [];
  if (runningHeat(e.heats)) out.push("A heat is still running.");
  if (log.length === 0) out.push("There are no scores yet.");
  const unscored =
    e.heats.filter((h) => h.status === "done").length < e.heats.length;
  if (unscored) out.push("Some heats haven't run.");
  return out;
}

export function publish(
  e: RailEvent,
  log: readonly ScoreEntry[],
  by: string,
  now: string,
  force = false,
): Out {
  if (!by.trim()) return no("Say who is publishing the results.");
  const issues = publishIssues(e, log);
  if (issues.length && !force) return no(issues[0]!);
  return ok(
    audit(
      { ...e, resultsPublished: true, status: "complete" },
      by.trim(),
      "Results published",
      now,
    ),
  );
}

export function unpublish(e: RailEvent, by: string, now: string): Out {
  return ok(
    audit(
      { ...e, resultsPublished: false },
      by.trim() || "Organizer",
      "Results withdrawn for correction",
      now,
    ),
  );
}

// ------------------------------------------------- sponsors, highlights

export function addHighlight(
  e: RailEvent,
  d: { riderId: string; title: string; url?: string },
  id: string,
  now: string,
): Out {
  if (!e.riders.some((r) => r.id === d.riderId)) return no("Pick the rider.");
  const t = d.title.trim();
  if (t.length < 3) return no("Give the highlight a title.");
  const url = d.url?.trim();
  if (url && !/^https:\/\/[^\s]+$/.test(url))
    return no("A video link starts with https://");
  return ok(
    audit(
      {
        ...e,
        highlights: [
          ...e.highlights,
          {
            id,
            riderId: d.riderId,
            title: t,
            url: url || undefined,
            hue: (e.highlights.length * 47 + 200) % 360,
            placeholder: false,
          },
        ],
      },
      "Organizer",
      `Highlight added: ${t}`,
      now,
    ),
  );
}

export function addSponsor(
  e: RailEvent,
  d: {
    name: string;
    line: string;
    tier: "title" | "presenting" | "community";
    confirmed: boolean;
  },
  id: string,
  now: string,
): Out {
  const n = d.name.trim();
  if (n.length < 2) return no("Name the sponsor.");
  return ok(
    audit(
      {
        ...e,
        sponsors: [
          ...e.sponsors,
          {
            id,
            name: n,
            tier: d.tier,
            line: d.line.trim(),
            confirmed: d.confirmed,
          },
        ],
      },
      "Organizer",
      `Sponsor added: ${n}`,
      now,
    ),
  );
}

export function confirmSponsor(e: RailEvent, id: string, now: string): Out {
  return ok(
    audit(
      {
        ...e,
        sponsors: e.sponsors.map((s) =>
          s.id === id ? { ...s, confirmed: true } : s,
        ),
      },
      "Organizer",
      "Sponsor confirmed",
      now,
    ),
  );
}

export interface Details {
  title?: string;
  date?: string;
  startTime?: string;
  venue?: string;
  heatSize?: number;
  heatMinutes?: number;
  finalCut?: number;
  runs?: number;
  scoring?: RailEvent["scoring"];
}

export function updateDetails(e: RailEvent, d: Details, now: string): Out {
  if (e.status === "complete") return no("A finished event can't be edited.");
  const started = e.heats.some((h) => h.status !== "scheduled");
  if (
    started &&
    (d.runs !== undefined ||
      d.scoring !== undefined ||
      d.heatSize !== undefined ||
      d.finalCut !== undefined)
  )
    return no(
      "Runs, scoring and heat size are locked once a heat has started.",
    );
  if (d.title !== undefined && d.title.trim().length < 3)
    return no("Give the event a name of at least three letters.");
  if (d.date !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(d.date))
    return no("Pick the date.");
  if (d.startTime !== undefined && !/^\d{2}:\d{2}$/.test(d.startTime))
    return no("Start time looks like 13:00.");
  const n = (v: number | undefined, lo: number, hi: number, what: string) =>
    v !== undefined && (!Number.isInteger(v) || v < lo || v > hi)
      ? `${what} must be ${lo} to ${hi}.`
      : null;
  const bad =
    n(d.runs, 1, 5, "Runs") ??
    n(d.heatSize, 2, 12, "Heat size") ??
    n(d.heatMinutes, 3, 60, "Heat minutes") ??
    n(d.finalCut, 0, 12, "Final size");
  if (bad) return no(bad);
  const next = {
    ...e,
    ...Object.fromEntries(Object.entries(d).filter(([, v]) => v !== undefined)),
    ...(d.title !== undefined ? { title: d.title.trim() } : {}),
    ...(d.venue !== undefined ? { venue: d.venue.trim() } : {}),
    ...(d.date !== undefined ? { season: seasonOf(d.date) } : {}),
  } as RailEvent;
  return ok(audit(next, "Organizer", "Event details changed", now));
}
