import { describe, expect, it } from "vitest";
import { applySession, unsound, type SessionCommand } from "./engine";
import {
  MINUTE,
  filled,
  isActiveGame,
  type Court,
  type Session,
  type Skill,
} from "./model";
import { ORG, T0, as, club, night } from "./testkit";

/**
 * Fairness of the rotation at club sizes (12/24/40 players, 3–6 courts,
 * 2.5 hours, 11–16 minute games). Prints the table the demo report quotes and
 * gates the property that matters: nobody is left out and the spread of games
 * played stays within two.
 */
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

function run(players: number, courtCount: number, minutes = 150, seed = 3) {
  const random = rng(seed);
  const skills: Skill[] = Array.from(
    { length: players },
    () => (1 + Math.floor(random() * 5)) as Skill,
  );
  const c = club(skills);
  c.rules.capacity = Math.max(c.rules.capacity, players);
  const base = c.courts;
  const courts: Court[] = [];
  for (let i = 0; i < courtCount; i++) {
    const proto = i < 3 ? base[i]! : base[1]!;
    courts.push({
      ...structuredClone(proto),
      id: (i + 1) as 1 | 2 | 3,
      name: `Court ${i + 1}`,
    });
  }
  c.courts = courts;
  let s: Session = night();
  const ids = skills.map((_, i) => `p${i + 1}`);
  const errors: string[] = [];
  const step = (actor: typeof ORG, cmd: SessionCommand, now: number) => {
    const out = applySession(c, s, actor, cmd, now);
    if (out.ok) s = out.value;
    else errors.push(`${cmd.type}:${out.error}`);
    const broken = unsound(c, s);
    if (broken) throw new Error(`unsound ${broken}`);
    return out.ok;
  };
  const opens = T0 - 600 * MINUTE;
  for (const id of ids) step(as(id), { type: "register" }, opens);
  for (const id of ids) {
    step(as(id), { type: "check-in" }, T0);
    step(as(id), { type: "play" }, T0);
  }
  const plan = new Map<string, number>();
  const rejoin = new Map<string, number>();
  const waits: number[] = [];
  for (let m = 0; m <= minutes; m++) {
    const now = T0 + m * MINUTE;
    for (const g of s.games.filter(isActiveGame)) {
      const four = filled(g.slots);
      if (
        g.status === "called" &&
        four.length === 4 &&
        !plan.has(g.id) &&
        now - g.calledAt >= 2 * MINUTE
      ) {
        step(as(four[0]!), { type: "accept", gameId: g.id }, now);
        step(as(four[1]!), { type: "start", gameId: g.id }, now);
        plan.set(g.id, now + (11 + Math.floor(random() * 6)) * MINUTE);
      }
      const end = plan.get(g.id);
      if (end && now >= end) {
        step(
          as(four[0]!),
          { type: "finish", gameId: g.id, score: [21, 14] },
          now,
        );
        step(as(four[3]!), { type: "confirm", gameId: g.id }, now);
        for (const id of four)
          rejoin.set(id, now + Math.floor(random() * 3) * MINUTE);
      }
    }
    for (const [id, at] of [...rejoin])
      if (now >= at) {
        step(as(id), { type: "play" }, now);
        rejoin.delete(id);
      }
    // longest current wait of anyone in the queue
    for (const q of s.queue) waits.push((now - q.since) / MINUTE);
  }
  const played = ids.map(
    (id) =>
      s.games.filter((g) => g.status === "finished" && g.slots.includes(id))
        .length,
  );
  const sorted = [...played].sort((a, b) => a - b);
  const finished = s.games.filter((g) => g.status === "finished").length;
  const maxWait = Math.max(0, ...waits);
  const mixed = s.games
    .filter((g) => g.status === "finished")
    .filter((g) => {
      const sk = filled(g.slots).map((id) => c.players[id]!.skill);
      return Math.max(...sk) - Math.min(...sk) >= 3;
    }).length;
  return {
    players,
    courtCount,
    minutes,
    finished,
    min: sorted[0],
    max: sorted.at(-1),
    median: sorted[Math.floor(sorted.length / 2)],
    spread: sorted.at(-1)! - sorted[0]!,
    maxWait,
    noGame: played.filter((p) => p === 0).length,
    mixed,
    refusals: [...new Set(errors)].slice(0, 4),
  };
}

describe("rotation measurement", () => {
  it("prints", () => {
    const rows: ReturnType<typeof run>[] = [];
    for (const [p, ct] of [
      [12, 3],
      [12, 4],
      [24, 3],
      [24, 4],
      [24, 5],
      [24, 6],
      [40, 4],
      [40, 5],
      [40, 6],
    ] as const)
      rows.push(run(p, ct));
    console.log(JSON.stringify(rows));
    for (const r of rows) {
      expect(
        r.noGame,
        `${r.players}p/${r.courtCount}c: someone never played`,
      ).toBe(0);
      expect(
        r.spread,
        `${r.players}p/${r.courtCount}c spread`,
      ).toBeLessThanOrEqual(2);
    }
  });
});
