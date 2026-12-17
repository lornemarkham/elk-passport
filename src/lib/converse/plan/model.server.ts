import "server-only";
import { z } from "zod";
import { call, type ModelUse } from "@/lib/converse/dialogue.model";
import { planProvider } from "@/lib/converse/provider";
import {
  claimsGrounded,
  fillTokens,
  namesGrounded,
} from "@/lib/converse/ground";
import {
  AVOIDS,
  INTERESTS,
  MEALS,
  MOODS,
  PARTY_KINDS,
  parseRequest,
  type PlanRequest,
} from "./request";

/**
 * **The model's two jobs in a planned day** (M1983), through the conversation
 * engine's one provider seam (`provider.ts`: OpenAI with `OPENAI_API_KEY`, or
 * a model on this machine) and its one call (`dialogue.model.ts`).
 *
 * 1. **Understand** — read the sentence (and the request so far) into the
 *    closed `PlanRequest`. Numbers it returns must be numbers the person said;
 *    a date must be one the words can mean; a place must be a scope id.
 *    Anything else is dropped and the rules' reading stands.
 * 2. **Choose and explain** — given each part of the day and the Atlas
 *    candidates the planner already found for it, pick one and say why in a
 *    sentence. It names a place only as `{n}`; a reply that types a name or a
 *    price, hour, distance or duration not in the facts is thrown away
 *    (`ground.ts`, Say It's rule).
 *
 * Neither job can add a place, a price or an hour. Both fail silently to the
 * deterministic answer.
 */
export const MAX_TOKENS_PLAN = { understand: 320, choose: 520 } as const;

const UNDERSTAND = `You turn what someone says about a day out in British Columbia, Canada, into JSON for a day planner.
Reply with ONLY a JSON object. Every key is optional; leave out anything not said or clearly implied:
{"date":"<YYYY-MM-DD>","dateSaid":"<their words>","from":<minutes>,"to":<minutes>,"hours":<number>,
 "party":{"kind":"<kind>","size":<number>,"adults":<number>,"kids":[{"age":<number>}]},
 "budget":{"total":<dollars>,"perPerson":<dollars>,"includes":["<meal>"],"freeOnly":<true|false>},
 "interests":[],"avoid":[],"meals":[],"skipMeals":[],"moods":[],
 "maxDriveMinutes":<number>,"walkOnly":<true|false>,"cautions":["<their need>"]}
Fill a field ONLY from what the person said; leave out everything else. Do not copy these placeholders.
Times are minutes after midnight. Resolve weekday names to the next such date on or after TODAY.
interests: ${INTERESTS.join(", ")}
avoid: ${AVOIDS.join(", ")}  ("nobody skis" / "non-skiers" -> avoid skiing; "one of us doesn't ski" is NOT avoid)
meals: ${MEALS.join(", ")}
moods: ${MOODS.join(", ")}
party.kind: ${PARTY_KINDS.join(", ")}
cautions: short phrases, in their words, for needs a listing cannot confirm (an allergy, a wheelchair, a dog, a stroller) — only if they said one.
Use numbers only if the person said them. Children's ages only as stated. Never name a business or venue.
If PREVIOUS REQUEST is given, return the WHOLE updated request: apply what the new words change and keep everything else exactly.`;

export async function understandWithModel(input: {
  said: string;
  prior: PlanRequest;
  today: string;
  pageDate: string;
  scopeName: string;
}): Promise<{ request?: PlanRequest; use?: ModelUse }> {
  const weekday = new Date(`${input.today}T12:00:00Z`).toLocaleDateString(
    "en-CA",
    {
      weekday: "long",
      timeZone: "UTC",
    },
  );
  const { value, use } = await call(
    UNDERSTAND,
    [
      `TODAY: ${input.today} (${weekday})`,
      `PAGE IS SHOWING: ${input.pageDate}`,
      `WHERE: ${input.scopeName}`,
      Object.keys(input.prior).length
        ? `PREVIOUS REQUEST: ${JSON.stringify(input.prior)}`
        : "PREVIOUS REQUEST: (none)",
      `PERSON SAID: ${input.said.slice(0, 600)}`,
    ].join("\n"),
    z.record(z.string(), z.unknown()),
    MAX_TOKENS_PLAN.understand,
    planProvider(),
  );
  if (!value) return { ...(use ? { use } : {}) };
  // Closed sets are enforced here; which fields are trusted is `trust.ts`.
  const request = parseRequest(value);
  return { request, ...(use ? { use } : {}) };
}

const CHOOSE = `You are Go Have a Day's planner: Canadian, warm, a little cheeky, plain facts first.
You get what a group asked for and, for each part of their day, numbered options. Every option is a real place or event from Atlas with its facts.
For each part pick the option that best suits THIS group (the first listed is the planner's own pick; change it only for a clear reason in the facts).
Write "why": one sentence of at most 22 words saying why it suits them. Name a place ONLY as its option number in braces, like {3} — never its name.
Then "summary": one or two sentences about the whole day, naming places only the same way, like {3} and {7}.
Never type a place's name. Never state a price, time, distance or duration that is not written in the facts or the request.
If a fact is missing (no price, hours not listed), you may say so.
Reply with ONLY JSON: {"picks":[{"part":"morning","n":2,"why":"{2} has ..."},{"part":"lunch","n":5,"why":"..."}],"summary":"Skate at {2}, then ..."}`;

const pick = z.object({
  part: z.string().max(20),
  n: z.number().int().min(1).max(60),
  why: z.string().max(240).optional(),
});
/** Tolerant of a model that strays: unreadable items are dropped, not the reply. */
const chosen = z.object({
  picks: z
    .array(z.unknown())
    .max(20)
    .transform((xs) =>
      xs.flatMap((x) => {
        const p = pick.safeParse(x);
        return p.success ? [p.data] : [];
      }),
    ),
  summary: z.string().max(400).optional().catch(undefined),
});

export interface OptionFacts {
  readonly n: number;
  readonly id: string;
  readonly title: string;
  readonly facts: readonly string[];
}

export interface PartOptions {
  readonly part: string;
  readonly label: string;
  readonly at: string;
  readonly options: readonly OptionFacts[];
}

export interface Chosen {
  readonly picks: Readonly<Record<string, { id: string; why?: string }>>;
  readonly summary?: string;
  readonly use?: ModelUse;
  /** Sentences thrown away for naming or claiming what the facts did not. */
  readonly refused: number;
}

/**
 * Claims a family would rely on — access, safety, money, diet — are said only
 * when an Atlas fact says them too. What they asked for doesn't count: "my mom
 * uses a wheelchair" is a need, not evidence that a museum is step-free.
 */
const QUALITIES: readonly RegExp[] = [
  /step[- ]free|accessib|wheelchair|ramp|elevator|lift access/i,
  /\bsafe/i,
  /budget|afford|cheap|inexpensive|good value|\bfree\b/i,
  /happy hour|gluten|vegan|vegetarian|allerg|dairy/i,
  /\bin the village\b/i,
];

/** "Suitable for a 3-year-old" needs Atlas to say who it's for — not merely nothing against. */
const FOR_KIDS =
  /year[- ]olds?|toddler|kid[- ]friendly|family[- ]friendly|suitable for (?:young )?(?:kids|children|famil)|for (?:young )?(?:kids|children)\b/i;
const SAYS_FOR_KIDS = /children: (?!Nothing)/;

export function qualitiesGrounded(text: string, facts: string): boolean {
  if (FOR_KIDS.test(text) && !SAYS_FOR_KIDS.test(facts)) return false;
  return QUALITIES.every((q) => !q.test(text) || q.test(facts));
}

export async function chooseWithModel(input: {
  said: readonly string[];
  /** Proper nouns that are the place itself ("Big White"), not invented. */
  names: readonly string[];
  request: PlanRequest;
  parts: readonly PartOptions[];
}): Promise<Chosen | undefined> {
  const all = input.parts.flatMap((p) => p.options);
  if (all.length === 0) return undefined;
  const listing = input.parts
    .map(
      (p) =>
        `PART ${p.part} (${p.label}, around ${p.at}):\n` +
        p.options
          .map((o) => `  ${o.n}. ${o.title} — ${o.facts.join("; ")}`)
          .join("\n"),
    )
    .join("\n");
  const { value, use } = await call(
    CHOOSE,
    [
      `THEY SAID: ${input.said.map((s) => `"${s.slice(0, 300)}"`).join(" then ")}`,
      `REQUEST: ${JSON.stringify(input.request)}`,
      listing,
    ].join("\n\n"),
    chosen,
    MAX_TOKENS_PLAN.choose,
    planProvider(),
  );
  if (!value) return use ? { picks: {}, use, refused: 0 } : undefined;
  const allowed = [
    ...input.said,
    JSON.stringify(input.request),
    ...all.flatMap((o) => o.facts),
    ...input.parts.map((p) => p.at),
  ].join(" \n ");
  const facts = all.flatMap((o) => o.facts).join(" \n ");
  let refused = 0;
  const say = (text: string | undefined, own = facts): string | undefined => {
    if (!text) return undefined;
    const filled = fillTokens(text, all);
    if (
      !filled ||
      !namesGrounded(text, input.names) ||
      !claimsGrounded(filled, allowed) ||
      !qualitiesGrounded(filled, own)
    ) {
      refused++;
      return undefined;
    }
    return filled;
  };
  const picks: Record<string, { id: string; why?: string }> = {};
  for (const p of value.picks) {
    const part = input.parts.find((x) => x.part === p.part);
    const option = part?.options.find((o) => o.n === p.n);
    if (!part || !option || picks[part.part]) continue;
    // "{n}" written literally means the pick's own option.
    const why = say(
      p.why?.replace(/\{n\}/gi, `{${p.n}}`),
      option.facts.join(" \n "),
    );
    picks[part.part] = { id: option.id, ...(why ? { why } : {}) };
  }
  const summary = say(value.summary);
  return {
    picks,
    ...(summary ? { summary } : {}),
    ...(use ? { use } : {}),
    refused,
  };
}
