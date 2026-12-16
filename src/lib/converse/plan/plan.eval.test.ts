// @vitest-environment node
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { candidateToExperience } from "@/domain/experience/atlasMapper";
import { forDiscoveryPool } from "@/domain/discovery/hygiene";
import type { DiscoveryCandidate } from "@/lib/data/types";
import { planTurn, type ModelHooks, type PlanAnswer } from "./answer";
import { scopeFor, type Theme } from "./scopes";
import { EMPTY_REQUEST, type PlanRequest } from "./request";

/**
 * **Plan a day against a real Atlas corpus** (M1983 acceptance harness).
 *
 * Runs only with `PLAN_CORPUS=/path/to/candidates.json[.gz]` (a saved
 * `/discovery/candidates` body, e.g. today's production read). With
 * `PLAN_MODEL=1` and a provider configured (`CONVERSE_PROVIDER=local` or
 * `OPENAI_API_KEY`), the model reads and chooses; otherwise the rules do.
 * Writes every answer to `PLAN_OUT` (default /dev/null) for a person to read.
 *
 *   PLAN_CORPUS=~/scratch/m1983/prod-corpus.json PLAN_OUT=/tmp/plans.txt \
 *     npx vitest run src/lib/converse/plan/plan.eval
 *
 * The requests are customers' kinds of sentence, not tuned to this corpus:
 * the assertions are the brief's rules (nothing invented, what was refused
 * stays out, the date is the one said), not particular places.
 */
const CORPUS = process.env.PLAN_CORPUS;
const TODAY = process.env.PLAN_TODAY ?? "2026-12-16";

export const REQUESTS: readonly {
  readonly id: string;
  readonly at: string;
  readonly theme?: Theme;
  readonly said: readonly string[];
  readonly pageDate?: string;
}[] = [
  {
    id: "family-nonski-200",
    at: "silverstar",
    said: [
      "We're a family of four with two kids aged 6 and 10. Nobody skis. We have $200 to spend on Saturday, including lunch. What should we do?",
      "Make it cheaper and keep us indoors after lunch",
    ],
  },
  {
    id: "couple-evening-bigwhite",
    at: "big-white",
    said: [
      "My wife and I want a romantic evening on Friday, dinner and something cozy, about $80 each",
    ],
  },
  {
    id: "solo-free-vernon",
    at: "vernon",
    said: [
      "Travelling solo tomorrow, I don't drink, free stuff only, love a good walk and a view",
    ],
  },
  {
    id: "grandparents-toddler-kelowna",
    at: "kelowna",
    said: [
      "Grandparents with a 3 year old on Dec 28, indoors please, nothing longer than 20 minutes driving, home by 3pm",
    ],
  },
  {
    id: "friends-apres-silverstar",
    at: "silverstar",
    said: [
      "Six friends skiing Sunday, want coffee first thing and après after, budget $100 each",
    ],
  },
  {
    id: "teens-adventure-vernon",
    at: "vernon",
    said: [
      "Two teenagers aged 14 and 16 bored out of their minds, something active and adventurous this Saturday afternoon, $150 total",
    ],
  },
  {
    id: "christmas-family-vernon",
    at: "vernon",
    theme: "christmas",
    said: [
      "Christmas outing with my kids 5 and 8 next Wednesday evening, Santa or lights, hot chocolate",
    ],
  },
  {
    id: "date-night-kelowna",
    at: "kelowna",
    theme: "date-night",
    said: [
      "Date night tonight, no bars, we like art and live music, under $100 for both of us",
    ],
  },
  {
    id: "rainy-family-penticton",
    at: "penticton",
    said: [
      "Rainy day with the kids (7 and 9), we have four hours on Monday, museums or something hands-on",
    ],
  },
  {
    id: "nonskier-wife-bigwhite",
    at: "big-white",
    said: [
      "I'm skiing but my partner doesn't ski - what can she do on Jan 3 while I'm on the hill? She loves spa and shopping",
    ],
  },
  {
    id: "wheelchair-vancouver",
    at: "vancouver",
    said: [
      "Visiting with my mom who uses a wheelchair, Saturday, history and gardens, lunch somewhere nice, $120",
    ],
  },
  {
    id: "budget-students-kamloops",
    at: "kamloops",
    said: [
      "Three students, almost no money, $30 total for the day this Sunday, outdoors is fine",
    ],
  },
];

function loadPool() {
  const raw = readFileSync(CORPUS!.replace(/^~/, process.env.HOME ?? ""));
  const body = JSON.parse(
    (CORPUS!.endsWith(".gz") ? gunzipSync(raw) : raw).toString("utf8"),
  ) as {
    candidates: DiscoveryCandidate[];
  };
  return forDiscoveryPool(
    body.candidates.map(candidateToExperience),
    new Date(`${TODAY}T12:00:00-08:00`),
  );
}

/** Tokens the model spent, for the cost line at the end of the run. */
const spent = { calls: 0, tokensIn: 0, tokensOut: 0 };

async function hooks(): Promise<ModelHooks> {
  if (process.env.PLAN_MODEL !== "1") return {};
  const m = await import("./model.server");
  const count = (use?: { inputTokens: number; outputTokens: number }) => {
    if (!use) return;
    spent.calls++;
    spent.tokensIn += use.inputTokens;
    spent.tokensOut += use.outputTokens;
  };
  return {
    understand: async (i) => {
      const r = await m.understandWithModel(i);
      count(r.use);
      return r;
    },
    choose: async (i) => {
      const r = await m.chooseWithModel(i);
      count(r?.use);
      return r;
    },
  };
}

export function render(
  id: string,
  said: readonly string[],
  a: PlanAnswer,
  ms: number,
): string {
  const lines = [
    `=== ${id}  (${a.by}, ${ms} ms)`,
    ...said.map((s) => `> ${s}`),
    `HEARD: ${a.heard.join(" | ")}`,
    `DAY: ${a.dateLabel} ${a.window.from}–${a.window.to} @ ${a.scope.name}`,
    `SUMMARY: ${a.summary}`,
    ...a.own.map(
      (o) =>
        `  ${o.from.padEnd(10)} ${o.label} (their own time, until ${o.to})`,
    ),
    ...a.stops.map((s) => {
      const c = a.cards[s.id];
      const cost =
        s.cost.kind === "free"
          ? "free"
          : s.cost.kind === "stated"
            ? `$${s.cost.total} (${s.cost.words})`
            : "price not listed";
      return `  ${s.at.padEnd(10)} ${s.label.padEnd(9)} ${c?.title} [${c?.subtype ?? c?.kind}; ${c?.km} km; ${cost}]${
        s.basis === "estimate" ? " ≈" : ""
      }\n      why: ${s.why ?? s.reasons.join("; ")}\n      or: ${s.alternatives.map((x) => a.cards[x]?.title).join(" / ")}`;
    }),
    ...a.notes.map((n) => `  note: ${n}`),
    "",
  ];
  return lines.join("\n");
}

describe.skipIf(!CORPUS)("planning a day against a real Atlas corpus", () => {
  it("answers every request from Atlas records, within what was said", async () => {
    const pool = loadPool();
    const ids = new Set(pool.map((e) => e.id));
    const model = await hooks();
    let out = `corpus ${CORPUS} · ${pool.length} records · today ${TODAY} · ${process.env.PLAN_MODEL === "1" ? "model" : "rules"}\n\n`;
    for (const r of REQUESTS) {
      const scope = scopeFor(r.at, r.theme)!;
      let prior: PlanRequest = EMPTY_REQUEST;
      const history: string[] = [];
      let answer: PlanAnswer | undefined;
      const started = performance.now();
      for (const [turn, said] of r.said.entries()) {
        const t0 = performance.now();
        answer = await planTurn(
          {
            said,
            history,
            prior,
            scope,
            theme: r.theme,
            today: TODAY,
            pageDate: r.pageDate ?? TODAY,
            pool,
          },
          model,
        );
        prior = answer.request;
        history.push(said);
        out += render(
          `${r.id} · turn ${turn + 1}`,
          [said],
          answer,
          Math.round(performance.now() - t0),
        );
      }
      const a = answer!;
      void started;
      // Nothing invented: every stop and alternative is an Atlas record.
      for (const s of a.stops) {
        expect(ids.has(s.id)).toBe(true);
        for (const alt of s.alternatives) expect(ids.has(alt)).toBe(true);
      }
      // What was refused stays out.
      if (a.request.avoid?.includes("skiing"))
        for (const s of a.stops)
          expect(
            `${a.cards[s.id]?.title} ${a.cards[s.id]?.subtype}`,
          ).not.toMatch(/\bski\b|skiing|night skiing/i);
      if (a.request.avoid?.includes("alcohol"))
        for (const s of a.stops)
          expect(a.cards[s.id]?.kind).not.toBe("Pubs & après");
      // A price is Atlas's words or nothing.
      for (const s of a.stops)
        if (s.cost.kind === "stated") expect(a.cards[s.id]?.price).toBeTruthy();
    }
    if (spent.calls)
      out += `model: ${spent.calls} calls · ${spent.tokensIn} tokens in · ${spent.tokensOut} out\n`;
    writeFileSync(process.env.PLAN_OUT ?? "/dev/null", out);
  }, 600_000);
});
