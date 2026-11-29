import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, it } from "vitest";
import type { DiscoveryCandidate } from "@/lib/data/types";
import { candidateToExperience } from "@/domain/experience/atlasMapper";
import { defaultFeed } from "@/domain/discovery/defaultFeed";
import { readAsk, readBack } from "./read";
import { answerAsk } from "./answer";

/**
 * **Ordinary search by category, against a real Atlas body** — a lens, not a
 * gate (M1187). `ASK_CORPUS=<candidates .json|.json.gz> ASK_OUT=<file>`.
 */
const CORPUS = process.env.ASK_CORPUS;
const WORDS = (process.env.ASK_WORDS ?? "").split("|").filter(Boolean);
const DEFAULT_WORDS = [
  "restaurants",
  "restaurant",
  "cafe",
  "cafes",
  "coffee",
  "coffee shop",
  "pub",
  "pubs",
  "bar",
  "bars",
  "brewery",
  "winery",
  "pizza",
  "sushi",
  "brunch",
  "patio",
  "food",
  "dinner",
  "lunch",
  "breakfast",
  "ice cream",
  "bakery",
  "events",
  "events this weekend",
  "live music",
  "concert",
  "market",
  "things to do",
  "activities",
  "winter",
  "skiing",
  "skating",
  "snow",
  "winter adventures",
  "museum",
  "movies",
  "kids",
  "spa",
  "golf",
];

describe.skipIf(!CORPUS)("category search against real Atlas", () => {
  it("prints what each word finds", () => {
    const raw = readFileSync(CORPUS!);
    const parsed = JSON.parse(
      (CORPUS!.endsWith(".gz") ? gunzipSync(raw) : raw).toString("utf8"),
    ) as { candidates: DiscoveryCandidate[] } | DiscoveryCandidate[];
    const cands = Array.isArray(parsed) ? parsed : parsed.candidates;
    const exps = cands.map(candidateToExperience);
    const all = defaultFeed(exps);
    const kinds = new Map<string, number>();
    for (const e of all) {
      const k = `${e.kind}/${e.subtype ?? "-"}`;
      kinds.set(k, (kinds.get(k) ?? 0) + 1);
    }
    const verbs = [
      ...new Set(
        all.flatMap((e) => (e.knowledge?.affordances ?? []).map((a) => a.name)),
      ),
    ];
    const out = [
      `corpus ${exps.length} · feed ${all.length}`,
      [...kinds]
        .sort((a, b) => b[1] - a[1])
        .map(([k, n]) => `${k}:${n}`)
        .join(" "),
    ];
    for (const said of WORDS.length ? WORDS : DEFAULT_WORDS) {
      const ask = readAsk(said, {
        today: process.env.ASK_TODAY ?? "2026-11-28",
        verbs,
      });
      const answer = answerAsk(all, ask, {
        today: process.env.ASK_TODAY ?? "2026-11-28",
        home: "Okanagan",
        reference: all,
      });
      out.push(
        `\n## "${said}"  read: ${readBack(ask, { today: "2026-11-28" }).join(" · ") || "-"}`,
        `   ${answer.heading} — ${answer.note}`,
        ...answer.picks.map(
          (p) =>
            `   • ${p.experience.title} [${p.experience.kind}/${p.experience.subtype ?? "-"}]`,
        ),
        ...(answer.picks.length ? [] : ["   (nothing)"]),
      );
    }
    writeFileSync(process.env.ASK_OUT ?? "/dev/stdout", out.join("\n"));
  });
});
