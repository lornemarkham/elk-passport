import { describe, expect, it } from "vitest";
import { pool } from "@/domain/silverstar/pool.test-helper";
import { planTurn, type ModelHooks } from "./answer";
import { scopeFor } from "./scopes";

/**
 * The planner end to end on Atlas's real SilverStar records (the committed
 * 2026-11-29 production read), with no model and with a fake one — so what a
 * model may and may not change is tested without a key.
 */
const scope = scopeFor("silverstar", "snow")!;
const today = "2026-11-29";
const ids = new Set(pool.map((e) => e.id));
const owner =
  "We're a family of four with two kids aged 6 and 10. Nobody skis. We have $200 to spend on Saturday, including lunch. What should we do?";

describe("planTurn on Atlas's SilverStar records", () => {
  it("reads the whole sentence, not one word, and plans only from Atlas", async () => {
    const a = await planTurn({
      said: owner,
      prior: {},
      scope,
      today,
      pageDate: today,
      pool,
    });
    expect(a.by).toBe("words");
    expect(a.date).toBe("2026-12-05");
    expect(a.request.party?.kids?.map((k) => k.age)).toEqual([6, 10]);
    expect(a.request.avoid).toContain("skiing");
    expect(a.request.budget?.total).toBe(200);
    expect(a.stops.length).toBeGreaterThan(0);
    for (const s of a.stops) {
      expect(ids.has(s.id)).toBe(true);
      expect(a.cards[s.id]).toBeDefined();
    }
    expect(a.stops.some((s) => s.slot === "lunch")).toBe(true);
    expect(new Set(a.stops.map((s) => s.id)).size).toBe(a.stops.length);
  });

  it("keeps the conversation: a refinement changes only what it says", async () => {
    const first = await planTurn({
      said: owner,
      prior: {},
      scope,
      today,
      pageDate: today,
      pool,
    });
    const next = await planTurn({
      said: "make it indoors after lunch",
      history: [owner],
      prior: first.request,
      scope,
      today,
      pageDate: today,
      pool,
    });
    expect(next.date).toBe(first.date);
    expect(next.request.budget?.total).toBe(200);
    expect(next.request.indoorsAfter).toBe("lunch");
  });

  it("plans the page's date when the words name none", async () => {
    const a = await planTurn({
      said: "something cozy for the two of us",
      prior: {},
      scope,
      today,
      pageDate: "2026-12-03",
      pool,
    });
    expect(a.date).toBe("2026-12-03");
  });

  it("lets a model choose among the candidates, never outside them, and one place once", async () => {
    let offered: string[] = [];
    const model: ModelHooks = {
      understand: async () => ({
        request: { moods: ["relaxed"], date: "2027-03-01", place: "vernon" },
      }),
      choose: async ({ parts }) => {
        offered = parts.flatMap((p) => p.options.map((o) => o.id));
        const first = parts[0]!;
        const picks: Record<string, { id: string; why?: string }> = {
          [first.part]: { id: "not-in-atlas", why: "Invented." },
        };
        // Every other part asks for the first part's own pick: refused as a duplicate.
        for (const p of parts.slice(1))
          picks[p.part] = { id: first.options[0]!.id };
        return { picks };
      },
    };
    const a = await planTurn(
      { said: owner, prior: {}, scope, today, pageDate: today, pool },
      model,
    );
    expect(a.by).toBe("model");
    // The model's date and place are not facts it is trusted with.
    expect(a.date).toBe("2026-12-05");
    expect(a.scope.id).toBe("silverstar");
    expect(a.request.moods).toContain("relaxed");
    for (const s of a.stops) expect(offered).toContain(s.id);
    expect(new Set(a.stops.map((s) => s.id)).size).toBe(a.stops.length);
  });
});
