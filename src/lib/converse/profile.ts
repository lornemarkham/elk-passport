/**
 * **Who the outing is for, remembered across the whole conversation (M1202).**
 *
 * A conversation that forgets "she's five" by the third turn is a search box
 * with a microphone. The profile is the part of what a person has said that
 * stays true until they say otherwise: who is coming, how old, for how long,
 * what they love and what they won't do. It is read from their own words
 * (here, deterministically) and may be added to by a model
 * (`dialogue.model.ts`); either way it holds only what the person said, never
 * a fact about a place.
 *
 * It is small on purpose and validated field by field (`parseProfile`), because
 * it travels in the browser's session and in a request body.
 */
export interface Kid {
  /** Years, where someone said one. Never defaulted. */
  readonly age?: number;
  /** "niece", "son" — only so the reply can say it the way they did. */
  readonly who?: string;
}

export interface Profile {
  readonly kids?: readonly Kid[];
  /** A date, said as one — "first date", "my girlfriend", "the two of us". */
  readonly couple?: true;
  /** Minutes after midnight. */
  readonly window?: { readonly from: number; readonly to: number };
  /** "this Saturday", "this afternoon", as they said it. */
  readonly when?: string;
  readonly likes?: readonly string[];
  readonly avoid?: readonly string[];
  /** Questions already put to them, so nothing is asked twice. */
  readonly asked?: readonly string[];
}

export const NO_PROFILE: Profile = {};

const WORD_NUMBERS: Readonly<Record<string, number>> = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
};
const NUM = `(\\d{1,2}|${Object.keys(WORD_NUMBERS).join("|")})`;
const toNumber = (s: string): number =>
  /^\d+$/.test(s) ? Number(s) : (WORD_NUMBERS[s.toLowerCase()] ?? NaN);

const RELATION =
  "niece|nephew|son|daughter|grandson|granddaughter|grandkid|grandchild|cousin|godson|goddaughter|stepson|stepdaughter";
const KID_WORD = new RegExp(
  `\\b(kids?|child|children|toddlers?|babies|baby|preschooler|${RELATION}|little ones?|youngsters?)\\b`,
  "i",
);
const YEAR_OLD = new RegExp(
  `\\b${NUM}(?:\\s*(?:and|&)\\s*(?:a\\s+)?${NUM})?[- ]*(?:years?|yrs?)[- ]*olds?\\b`,
  "i",
);
const AGE_IS = new RegExp(
  `\\b(?:aged?|is|she'?s|he'?s|they'?re|turning|turns|just turned)\\s+${NUM}\\b(?!\\s*(?:pm|am|p\\.m|a\\.m|:|o'clock|minutes?|mins?|hours?|hrs?|km|dollars?|bucks|\\$))`,
  "i",
);
const NO_KIDS =
  /\b(?:no kids|without (?:the )?(?:kids|children)|kids? (?:aren'?t|are not) coming|just (?:the two of us|us two|us|me and \w+)|adults only|leave the kids)\b/i;
const COUPLE =
  /\b(?:first date|date night|a date|my (?:girlfriend|boyfriend|wife|husband|partner|fianc[eé]e?)|the two of us|just us two|romantic|just met (?:a|this) (?:girl|guy|woman|man))\b/i;
const COUNT = new RegExp(`\\b${NUM}\\s+(?:kids|children|little ones)\\b`, "i");

const toMinutes = (h: number, m: number, mer: string | undefined): number => {
  let hour = h % 12;
  if (mer?.toLowerCase().startsWith("p")) hour += 12;
  else if (!mer && h < 7) hour += 12;
  else if (!mer && h === 12) hour = 12;
  return hour * 60 + m;
};

/** "from 4 until 10", "4pm to 10pm", "between 2 and 5". */
const WINDOW =
  /\b(?:from|between|starting at|start at)?\s*(\d{1,2})(?::(\d\d))?\s*(am|pm|a\.m\.|p\.m\.)?\s*(?:to|until|till|through|-|–|and)\s*(\d{1,2})(?::(\d\d))?\s*(am|pm|a\.m\.|p\.m\.)?\b/i;
const WHEN =
  /\b(?:this|next|on)\s+(?:(?:early |late )?(?:morning|afternoon|evening|weekend)|saturday|sunday|monday|tuesday|wednesday|thursday|friday)\b|\btonight\b|\btomorrow(?: (?:morning|afternoon|evening))?\b|\btoday\b/i;
const LIKES =
  /(?<!n['’]t\s)(?<!\bnot\s)(?<!\bnever\s)\b(?:loves?|likes?|is (?:really |very )?into|obsessed with|crazy about|enjoys?|a (?:big )?fan of|adores?|is mad about)\s+([^.,;!?]+)/gi;
const AVOID =
  /\b(?:doesn['’]?t|don['’]?t|does not|do not|hates?|can['’]?t stand|isn['’]?t (?:a fan of|into)|afraid of|scared of)\s+(?:like |want |enjoy |love )?([^.,;!?]+)/gi;

const clip = (s: string): string =>
  s
    .replace(/\s+(?:but|because|and (?:she|he|they|i|we)|so|though)\b.*$/i, "")
    .replace(/^(?:the|a|an|being)\s+/i, "")
    .trim()
    .split(/\s+/)
    .slice(0, 5)
    .join(" ");

const add = (list: readonly string[] | undefined, item: string): string[] => {
  const x = item.toLowerCase();
  if (!x || x.length > 40) return [...(list ?? [])];
  return [...new Set([...(list ?? []).filter((y) => y !== x), x])].slice(-8);
};

/** One sentence's worth of what the person said about themselves. */
function readSentence(
  profile: Profile,
  sentence: string,
  options: { onlyIfRemembered?: boolean } = {},
): Profile {
  let next: Profile = { ...profile };
  const text = sentence.replace(/\s+/g, " ").trim();
  if (!text) return next;

  if (NO_KIDS.test(text)) {
    next = { ...next, kids: undefined };
  } else if (KID_WORD.test(text)) {
    const who = KID_WORD.exec(text)?.[1]?.toLowerCase();
    const plain = who && RELATION.split("|").includes(who) ? who : undefined;
    const ages: number[] = [];
    const yo = YEAR_OLD.exec(text);
    if (yo) {
      for (const g of [yo[1], yo[2]])
        if (g && toNumber(g) <= 17) ages.push(toNumber(g));
    } else {
      const is = AGE_IS.exec(text);
      if (is && toNumber(is[1]!) <= 17) ages.push(toNumber(is[1]!));
    }
    const counted = COUNT.exec(text);
    const howMany = Math.min(
      4,
      Math.max(ages.length, counted ? toNumber(counted[1]!) || 1 : 1),
    );
    next = {
      ...next,
      kids: Array.from({ length: howMany }, (_, i) => ({
        ...(ages[i] !== undefined ? { age: ages[i]! } : {}),
        ...(plain ? { who: plain } : {}),
      })),
    };
    next = { ...next, couple: undefined };
  } else if (next.kids?.length === 1 && next.kids[0]!.age !== undefined) {
    // "Actually, she's six" — an age with nobody named updates the one child.
    const is = AGE_IS.exec(text) ?? YEAR_OLD.exec(text);
    if (
      is &&
      toNumber(is[1]!) <= 17 &&
      /\b(?:actually|sorry|no|she'?s|he'?s)\b/i.test(text)
    )
      next = {
        ...next,
        kids: [{ ...next.kids[0]!, age: toNumber(is[1]!) }],
      };
  } else if (next.kids?.length && next.kids.every((k) => k.age === undefined)) {
    // The answer to "how old?" — "five", "she's five", "5 years old", "4 and 7".
    const one = `${NUM}(?:\\s*(?:years?|yrs?)(?:\\s*old)?)?`;
    const list = new RegExp(
      `^\\W*(?:they'?re |she'?s |he'?s |about |around |nearly |almost |ages? |aged )?${one}(?:\\s*(?:,|and|&)\\s*${one})*\\W*$`,
      "i",
    );
    if (list.test(text)) {
      const ages = [
        ...text.matchAll(new RegExp(`\\b${NUM}\\b(?!\\s*(?:pm|am))`, "gi")),
      ]
        .map((m) => toNumber(m[1]!))
        .filter((n) => Number.isFinite(n) && n >= 0 && n <= 17)
        .slice(0, 4);
      if (ages.length) {
        const who = next.kids[0]!.who;
        next = {
          ...next,
          kids: ages.map((age) => ({ age, ...(who ? { who } : {}) })),
        };
      }
    }
  }

  // Changing your mind: a date for two replaces the children, and children replace the date.
  if (COUPLE.test(text) && !KID_WORD.test(text))
    next = { ...next, couple: true, kids: undefined };

  const w = WINDOW.exec(text);
  if (w && !options.onlyIfRemembered) {
    const mer1 = w[3];
    const mer2 = w[6];
    let to = toMinutes(Number(w[4]), Number(w[5] ?? 0), mer2);
    let from = toMinutes(Number(w[1]), Number(w[2] ?? 0), mer1 ?? mer2);
    if (from >= to) from = toMinutes(Number(w[1]), Number(w[2] ?? 0), mer1);
    // "4 to 10": nobody means 10 in the morning.
    if (from >= to && !mer2 && to + 720 <= 1440 && Number(w[4]) <= 12)
      to += 720;
    if (from < to && Number(w[1]) <= 12 && Number(w[4]) <= 12)
      next = { ...next, window: { from, to } };
  }
  const when = WHEN.exec(text);
  if (when && !text.trim().endsWith("?"))
    next = { ...next, when: when[0].toLowerCase() };

  for (const m of text.matchAll(LIKES)) {
    const item = clip(m[1]!);
    if (
      item &&
      !/^(?:that|this|it|them|those|these|to|a lot|the idea|the sound)\b/i.test(
        item,
      )
    )
      next = { ...next, likes: add(next.likes, item) };
  }
  for (const m of text.matchAll(AVOID)) {
    const item = clip(m[1]!);
    if (item && !/^(?:know|think|have|want to)\b/i.test(item))
      next = { ...next, avoid: add(next.avoid, item) };
  }
  return clean(next);
}

/** **Fold what was just said into what was already known.** */
export function readProfile(
  before: Profile | undefined,
  sentences: readonly string[],
): Profile {
  return sentences.reduce<Profile>(
    (p, s) => readSentence(p, s),
    before ?? NO_PROFILE,
  );
}

/** A model's additions, applied the same way: later words win, nothing grows without bound. */
export function mergeProfile(
  before: Profile | undefined,
  update: Profile | undefined,
): Profile {
  if (!update) return before ?? NO_PROFILE;
  const base = before ?? NO_PROFILE;
  return clean({
    ...base,
    ...(update.kids ? { kids: update.kids } : {}),
    ...(update.couple ? { couple: true as const, kids: undefined } : {}),
    ...(update.window ? { window: update.window } : {}),
    ...(update.when ? { when: update.when } : {}),
    likes: [...new Set([...(base.likes ?? []), ...(update.likes ?? [])])].slice(
      -8,
    ),
    avoid: [...new Set([...(base.avoid ?? []), ...(update.avoid ?? [])])].slice(
      -8,
    ),
    asked: [...new Set([...(base.asked ?? []), ...(update.asked ?? [])])].slice(
      -12,
    ),
  });
}

export const asking = (profile: Profile | undefined, topic: string): Profile =>
  mergeProfile(profile, { asked: [topic] });

function clean(p: Profile): Profile {
  return Object.fromEntries(
    Object.entries(p).filter(
      ([, v]) => v !== undefined && !(Array.isArray(v) && v.length === 0),
    ),
  ) as Profile;
}

/** The age the answer should be measured for: the youngest child said. */
export function childAgeOf(profile: Profile | undefined): number | undefined {
  const ages = (profile?.kids ?? []).flatMap((k) =>
    k.age !== undefined ? [k.age] : [],
  );
  return ages.length ? Math.min(...ages) : undefined;
}

export const hasKids = (profile: Profile | undefined): boolean =>
  (profile?.kids?.length ?? 0) > 0;

/** "a five-year-old niece", for a reply that says it back the way they did. */
export function kidPhrase(profile: Profile | undefined): string | undefined {
  const kids = profile?.kids ?? [];
  if (kids.length === 0) return undefined;
  if (kids.length === 1) {
    const k = kids[0]!;
    const age = k.age !== undefined ? `${k.age}-year-old` : "";
    return `a ${age ? `${age} ` : ""}${k.who ?? "child"}`;
  }
  const ages = kids.flatMap((k) => (k.age !== undefined ? [k.age] : []));
  return `${kids.length} kids${ages.length ? ` (${ages.join(" and ")})` : ""}`;
}

/** **A profile from outside, checked** field by field. */
export function parseProfile(raw: unknown): Profile | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const p = raw as Record<string, unknown>;
  const words = (v: unknown, max = 8): string[] =>
    Array.isArray(v)
      ? v
          .filter(
            (x): x is string =>
              typeof x === "string" && x.trim().length > 0 && x.length <= 40,
          )
          .map((x) => x.trim().toLowerCase())
          .slice(-max)
      : [];
  const kids = Array.isArray(p.kids)
    ? p.kids.slice(0, 4).flatMap((k): Kid[] => {
        if (!k || typeof k !== "object") return [];
        const o = k as Record<string, unknown>;
        const age =
          typeof o.age === "number" &&
          Number.isInteger(o.age) &&
          o.age >= 0 &&
          o.age <= 17
            ? o.age
            : undefined;
        const who =
          typeof o.who === "string" && /^[a-z ]{2,20}$/i.test(o.who)
            ? o.who.toLowerCase()
            : undefined;
        return [
          { ...(age !== undefined ? { age } : {}), ...(who ? { who } : {}) },
        ];
      })
    : undefined;
  const w =
    p.window && typeof p.window === "object"
      ? (p.window as Record<string, unknown>)
      : undefined;
  const from = typeof w?.from === "number" ? w.from : NaN;
  const to = typeof w?.to === "number" ? w.to : NaN;
  const out = clean({
    ...(kids && kids.length ? { kids } : {}),
    ...(p.couple === true ? { couple: true as const } : {}),
    ...(from >= 0 && to <= 1440 && from < to ? { window: { from, to } } : {}),
    ...(typeof p.when === "string" && p.when.length <= 40
      ? { when: p.when.trim().toLowerCase() }
      : {}),
    likes: words(p.likes),
    avoid: words(p.avoid),
    asked: words(p.asked, 12),
  });
  return Object.keys(out).length ? out : undefined;
}

export const clock = (m: number): string => {
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return `${h % 12 || 12}${mm ? `:${String(mm).padStart(2, "0")}` : ""} ${h < 12 ? "am" : "pm"}`;
};

/** The profile as short phrases the screen can show and the person can correct. */
export function profileChips(profile: Profile | undefined): string[] {
  if (!profile) return [];
  const out: string[] = [];
  const kids = kidPhrase(profile);
  if (kids) out.push(kids);
  if (profile.couple) out.push("a date for two");
  if (profile.window)
    out.push(`${clock(profile.window.from)} – ${clock(profile.window.to)}`);
  if (profile.when) out.push(profile.when);
  for (const l of profile.likes ?? []) out.push(`likes ${l}`);
  for (const a of profile.avoid ?? []) out.push(`not ${a}`);
  return out;
}
