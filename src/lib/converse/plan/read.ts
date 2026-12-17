import { readBrief } from "@/domain/day/brief";
import { commitmentsIn, withCommitments } from "./commitments";
import { townIn } from "@/domain/day/intent";
import { addDays, isoWeekday } from "@/domain/silverstar/filters";
import {
  prune,
  type Avoid,
  type Interest,
  type Meal,
  type Mood,
  type Party,
  type PlanRequest,
} from "./request";

/**
 * **The words, read by rules** (M1983) — the floor under the model.
 *
 * Works with no key, no network and no spend, and is what the page answers
 * with when no model is configured or a model fails. It is deliberately
 * careful rather than clever: it reads numbers, dates and plain phrases, and
 * understands *negation* ("nobody skis" is not an interest in skiing — the
 * Day Builder's reader got that wrong on the owner's own test sentence).
 *
 * Only what the sentence said is returned; `mergeRequest` keeps the rest of
 * the conversation.
 */
export interface ReadContext {
  /** `YYYY-MM-DD` today, where the experience is. */
  readonly today: string;
  /** The date the page is showing, used when the words name none. */
  readonly pageDate?: string;
}

const NUM: Readonly<Record<string, number>> = {
  a: 1,
  an: 1,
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
  couple: 2,
  pair: 2,
};
const N =
  "(\\d{1,2}|a|an|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)";
const num = (w: string | undefined): number | undefined =>
  w === undefined
    ? undefined
    : /^\d+$/.test(w)
      ? Number(w)
      : NUM[w.toLowerCase()];

const WEEKDAYS = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
];
const MONTHS = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec",
];

/** The next date (today included) that falls on an ISO weekday. */
export function nextWeekday(today: string, iso: number): string {
  const diff = (iso - isoWeekday(today) + 7) % 7;
  return addDays(today, diff);
}

/** A date from the words: today, tomorrow, a weekday, "Dec 19", "the 19th". */
export function dateIn(
  text: string,
  today: string,
): { date: string; said: string } | undefined {
  const t = text.toLowerCase();
  const iso = /\b(20\d{2}-\d{2}-\d{2})\b/.exec(t);
  if (iso) return { date: iso[1]!, said: iso[1]! };
  if (/\b(today|tonight|this (morning|afternoon|evening))\b/.test(t))
    return { date: today, said: /tonight/.test(t) ? "tonight" : "today" };
  if (/\btomorrow\b/.test(t))
    return { date: addDays(today, 1), said: "tomorrow" };
  const md =
    /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b/.exec(
      t,
    ) ??
    /\b(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\b/.exec(
      t,
    );
  if (md) {
    const [mWord, dWord] = /^\d/.test(md[1]!)
      ? [md[2]!, md[1]!]
      : [md[1]!, md[2]!];
    const month = MONTHS.indexOf(mWord.slice(0, 3)) + 1;
    const dayN = Number(dWord);
    if (month > 0 && dayN >= 1 && dayN <= 31) {
      let year = Number(today.slice(0, 4));
      let date = `${year}-${String(month).padStart(2, "0")}-${String(dayN).padStart(2, "0")}`;
      if (date < today) {
        year += 1;
        date = `${year}-${date.slice(5)}`;
      }
      return { date, said: md[0] };
    }
  }
  const nth = /\b(?:on\s+)?the\s+(\d{1,2})(?:st|nd|rd|th)\b/.exec(t);
  if (nth) {
    const dayN = Number(nth[1]);
    if (dayN >= 1 && dayN <= 31) {
      let [y, m] = [Number(today.slice(0, 4)), Number(today.slice(5, 7))];
      let date = `${y}-${String(m).padStart(2, "0")}-${String(dayN).padStart(2, "0")}`;
      if (date < today) {
        m += 1;
        if (m > 12) {
          m = 1;
          y += 1;
        }
        date = `${y}-${String(m).padStart(2, "0")}-${String(dayN).padStart(2, "0")}`;
      }
      return { date, said: `the ${nth[1]}${nth[0].slice(-2)}` };
    }
  }
  if (/\b(this )?weekend\b/.test(t))
    return {
      date: isoWeekday(today) === 7 ? today : nextWeekday(today, 6),
      said: "this weekend",
    };
  // Full names only: "sat" and "sun" are ordinary words too.
  for (let i = 0; i < 7; i++) {
    const w = WEEKDAYS[i]!;
    const m = new RegExp(`\\b(next\\s+)?(${w})\\b`).exec(t);
    if (!m) continue;
    let date = nextWeekday(today, i + 1);
    if (m[1] && date === today) date = addDays(date, 7);
    return {
      date,
      said: `${m[1] ? "next " : ""}${w[0]!.toUpperCase()}${w.slice(1)}`,
    };
  }
  return undefined;
}

/** "kids aged 6 and 10", "a 6-year-old", "my daughter is 8", "ages 4, 7 and 9". */
export function agesIn(text: string): number[] {
  const t = text.toLowerCase();
  const ages: number[] = [];
  const list =
    /\b(?:aged?|ages|who are|are)\s+((?:\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)(?:\s*(?:,|and|&)\s*(?:\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve))*)/g;
  for (const m of t.matchAll(list)) {
    // "we are 4" is a headcount, not an age.
    const before = t.slice(Math.max(0, m.index - 12), m.index);
    if (
      /\b(we|there)\s*$/.test(before) ||
      /\bof us\b/.test(t.slice(m.index, m.index + 40))
    )
      continue;
    for (const w of m[1]!.split(/\s*(?:,|and|&)\s*/)) {
      const n = num(w.trim());
      if (n !== undefined && n <= 17) ages.push(n);
    }
  }
  // "my kids 5 and 8", "the kids (7 and 9)".
  for (const m of t.matchAll(
    /\b(?:kids|children|boys|girls|sons|daughters|grandkids|grandchildren|teens|teenagers)\s*\(?\s*(\d{1,2}(?:\s*(?:,|and|&)\s*\d{1,2})*)\s*\)?(?!\s*(?:years?|yrs?|hours?|minutes?|km|\$|dollars))/g,
  )) {
    for (const w of m[1]!.split(/\s*(?:,|and|&)\s*/)) {
      const n = Number(w);
      if (n <= 17) ages.push(n);
    }
  }
  // "6 and 10 year olds": the first number belongs to the same phrase.
  for (const m of t.matchAll(
    /\b(\d{1,2})\s*(?:,|and|&)\s*(?=\d{1,2}[- ]?(?:year|yr))/g,
  )) {
    const n = Number(m[1]);
    if (n <= 17) ages.push(n);
  }
  for (const m of t.matchAll(
    new RegExp(`\\b${N}[- ]?(?:year|yr)s?[- ]?olds?\\b`, "g"),
  )) {
    const n = num(m[1]);
    if (n !== undefined && n <= 17) ages.push(n);
  }
  for (const m of t.matchAll(
    /\b(?:son|daughter|kid|child|boy|girl|niece|nephew|grandson|granddaughter)\s+(?:is|who's|who is)\s+(\d{1,2})\b/g,
  )) {
    const n = Number(m[1]);
    if (n <= 17) ages.push(n);
  }
  return ages.slice(0, 12);
}

/** Who is going: the shape of the party from the words alone. */
export function partyIn(text: string): Party | undefined {
  const t = text.toLowerCase();
  let size: number | undefined;
  let adults: number | undefined;
  let kidCount: number | undefined;
  let kind: Party["kind"];

  const family = new RegExp(`\\bfamily of ${N}\\b`).exec(t);
  if (family) {
    size = num(family[1]);
    kind = "family";
  }
  const group =
    new RegExp(`\\b(?:group|party) of ${N}\\b`).exec(t) ??
    new RegExp(`\\b(?:there are|there's|we are|we're) ${N}(?: of us)?\\b`).exec(
      t,
    ) ??
    new RegExp(`\\b${N} of us\\b`).exec(t);
  if (group && size === undefined) size = num(group[1]);
  const kids = new RegExp(
    `\\b${N}\\s+(?:little\\s+|young\\s+|small\\s+)?(?:kids|children|boys|girls|sons|daughters|grandkids|grandchildren|teens|teenagers|kiddos)\\b`,
  ).exec(t);
  if (kids) kidCount = num(kids[1]);
  const adultsSaid = new RegExp(
    `\\b${N}\\s+(?:adults|grown-?ups|parents)\\b`,
  ).exec(t);
  if (adultsSaid) adults = num(adultsSaid[1]);
  const friends = new RegExp(
    `\\b${N}\\s+(?:friends|buddies|girlfriends|guys|girls|ladies|students|people|adults|of us)\\b`,
  ).exec(t);
  const elders =
    /\b(grandparents|my (mom|mum|dad|mother|father|parents|grandma|grandpa)|me and my (mom|mum|dad|mother|father))\b/.exec(
      t,
    );

  const ages = agesIn(t);
  const singleKid =
    /\b(my|our|a|the)\s+(son|daughter|kid|child|boy|girl|niece|nephew|grandson|granddaughter|toddler|baby)\b/.test(
      t,
    ) || /\b(with|and)\s+(a|my|our)\s+\d{1,2}[- ]?(year|yr)/.test(t);
  if (kidCount === undefined && ages.length) kidCount = ages.length;
  if (kidCount === undefined && singleKid) kidCount = 1;
  if (/\b(the |with (the |our |my )?)?kids\b/.test(t) && kidCount === undefined)
    kidCount = Math.max(ages.length, 1);

  const coupleWords =
    /\b(my (wife|husband|partner|girlfriend|boyfriend|fianc[eé]e?|spouse)( and i| and me)?|(wife|husband|partner) and i|the two of us|we're a couple|as a couple|date night|anniversary|romantic)\b/;
  const soloWords =
    /\b(just me|by myself|on my own|alone|solo|travell?ing alone|i'?m travell?ing|myself)\b/;

  if (!kind) {
    if (kidCount) kind = "family";
    else if (soloWords.test(t)) kind = "solo";
    else if (coupleWords.test(t)) kind = "couple";
    else if (
      friends ||
      /\b(friends|crew|buddies|the gang|the guys|the girls|students)\b/.test(t)
    )
      kind = /\b(people|adults|of us)\b/.test(friends?.[0] ?? "")
        ? undefined
        : "friends";
    else if (/\bfamily\b/.test(t)) kind = "family";
  }
  if (kind === "solo" && adults === undefined && size === undefined) {
    adults = 1;
    size = 1;
  }
  if (kind === "couple" && !kidCount && adults === undefined) adults = 2;
  // Grandparents are two; "with my mom" is two (the speaker and her); "my parents" three.
  if (elders && adults === undefined)
    adults = /grandparents/.test(elders[0])
      ? 2
      : /parents/.test(elders[0])
        ? 3
        : 2;
  if (friends && size === undefined) size = num(friends[1]);
  if (size !== undefined && kidCount !== undefined && adults === undefined)
    adults = Math.max(0, size - kidCount);
  if (
    kind === "family" &&
    adults === undefined &&
    kidCount &&
    size === undefined
  )
    adults = /\b(single (mom|dad|parent)|me and (my|the) kids?)\b/.test(t)
      ? 1
      : undefined;

  const kidsArr =
    kidCount !== undefined
      ? Array.from({ length: Math.min(kidCount, 12) }, (_, i) =>
          ages[i] !== undefined ? { age: ages[i] } : {},
        )
      : ages.length
        ? ages.map((age) => ({ age }))
        : undefined;
  const party: Party = {
    ...(kind ? { kind } : {}),
    ...(size !== undefined ? { size } : {}),
    ...(adults !== undefined ? { adults } : {}),
    ...(kidsArr ? { kids: kidsArr } : {}),
  };
  return Object.keys(party).length ? party : undefined;
}

/** Things they will not do, read with their negation. */
/** "Keep us indoors after lunch" — indoors for part of the day, not all of it. */
export function indoorsAfterIn(text: string): Meal | undefined {
  const t = text.toLowerCase();
  const m =
    t.match(
      /\b(?:indoors?|inside)\b[^.!?]{0,20}?\bafter (breakfast|coffee|lunch|dinner)\b/,
    ) ??
    t.match(
      /\bafter (breakfast|coffee|lunch|dinner)\b[^.!?]{0,30}?\b(?:indoors?|inside)\b/,
    );
  return m ? (m[1] as Meal) : undefined;
}

export function avoidsIn(text: string): Avoid[] {
  const t = text.toLowerCase();
  const out = new Set<Avoid>();
  if (
    /\b(nobody|no ?one|none of us|neither of us|we don'?t|we do not|don'?t|doesn'?t|can'?t|won'?t|not)\s+(\w+\s+)?(skis?|skiing|snowboard\w*|ride)\b/.test(
      t,
    ) ||
    /\b(non-?skiers?|no skiing|not skiing|not into skiing|without skiing|skip (the )?skiing|aren'?t skiers|not skiers)\b/.test(
      t,
    )
  ) {
    // "one of us doesn't ski" is a mixed group, not a day without skiing.
    if (
      !/\b(one|some|two|half|a couple|a few)( of (us|them|the \w+))?\s+(doesn'?t|don'?t|can'?t|won'?t|isn'?t|aren'?t)\b/.test(
        t,
      ) &&
      !/\b(one|some|two|half) of (us|them)\b/.test(t)
    )
      out.add("skiing");
  }
  if (
    /\b(no (alcohol|booze|drinking|bars?|pubs?|beer|wine)|don'?t drink|sober|alcohol-?free|not drinking|dry day)\b/.test(
      t,
    )
  )
    out.add("alcohol");
  if (
    !indoorsAfterIn(t) &&
    /\b(indoors?( only)?|inside|out of the (cold|rain|snow|weather)|stay warm|warm place|it'?s (cold|raining|pouring)|rainy|not outside|nothing outdoors|no outdoor)\b/.test(
      t,
    ) &&
    !/\b(outdoors and indoors|indoor or outdoor)\b/.test(t)
  )
    out.add("outdoors");
  if (
    /\b(no driving|don'?t want to drive|not drive far|close by|nothing far|stay close|no long drives?)\b/.test(
      t,
    )
  )
    out.add("long-drive");
  if (/\b(no shopping|hate shopping|skip (the )?shops?)\b/.test(t))
    out.add("shopping");
  return [...out];
}

const INTEREST_WORDS: readonly [RegExp, Interest][] = [
  [/\btub(e|ing)\b/, "tubing"],
  [/\bskat(e|ing)\b/, "skating"],
  [/\bsnowshoe\w*/, "snowshoeing"],
  [/\b(nordic|cross[- ]country)\b/, "nordic"],
  [/\b(sled\w*|toboggan\w*)\b/, "sledding"],
  [/\b(hike|hikes|hiking|walk|walks|trail|trails)\b/, "hiking"],
  [/\b(nature|outdoors|outside|fresh air|forest|lake|waterfall)\b/, "nature"],
  [/\b(views?|viewpoint|lookout|scenic|sunset)\b/, "views"],
  [/\bmuseums?\b/, "museums"],
  [/\b(history|historic)\b/, "history"],
  [/\b(art|gallery|galleries|paint\w*|pottery|craft\w*)\b/, "art"],
  [/\b(shop|shops|shopping|boutiques?)\b/, "shopping"],
  [/\bmarkets?\b/, "markets"],
  [/\b(live music|concert|band|gig)\b/, "live-music"],
  [/\b(show|shows|theatre|theater|performance)\b/, "shows"],
  [/\b(movie|movies|cinema|film)\b/, "movies"],
  [/\b(games?|arcade|escape room|board games)\b/, "games"],
  [/\bbowling\b/, "bowling"],
  [/\b(swim\w*|pool|splash)\b/, "swimming"],
  [/\b(animals?|zoo|wildlife|petting)\b/, "animals"],
  [/\bfarms?\b/, "farms"],
  [/\b(spa|massage|hot tub|sauna|relax\w*)\b/, "spa"],
  [/\b(coffee|caf[eé]|latte|espresso)\b/, "coffee"],
  [/\b(dessert|ice cream|chocolate|bakery|treats?|hot chocolate)\b/, "dessert"],
  [/\b(wine|winery|wineries)\b/, "wine"],
  [/\b(beer|brewery|breweries|craft beer)\b/, "beer"],
  [/\b(christmas|santa|holiday)\b/, "christmas"],
  [/\b(lights|light display|light up)\b/, "lights"],
  [/\b(events?|what'?s on|festival)\b/, "events"],
  [/\b(play ?ground|play ?centre|play ?center|trampoline|bounce)\b/, "play"],
  [/\b(lesson|lessons|class|classes|workshop|learn)\b/, "classes"],
  [/\b(photo\w*)\b/, "photography"],
];

/** Things they want, not counting what they said no to. */
export function interestsIn(text: string, avoid: readonly Avoid[]): Interest[] {
  const t = text.toLowerCase();
  const out = new Set<Interest>();
  for (const [re, interest] of INTEREST_WORDS) {
    const m = re.exec(t);
    if (!m) continue;
    // "no shopping", "don't want to hike": a negated word is not a want.
    const before = t.slice(Math.max(0, m.index - 24), m.index);
    if (
      /\b(no|not|don'?t|doesn'?t|nobody|without|skip|hate|avoid|never)\b[^.,;]*$/.test(
        before,
      )
    )
      continue;
    out.add(interest);
  }
  if (/\b(ski|skiing|skis)\b/.test(t) && !avoid.includes("skiing")) {
    const m = /\b(ski|skiing|skis)\b/.exec(t)!;
    const before = t.slice(Math.max(0, m.index - 24), m.index);
    if (
      !/\b(no|not|don'?t|doesn'?t|nobody|without|skip|non)\b[^.,;]*$/.test(
        before,
      )
    )
      out.add("skiing");
  }
  if (/\bsnowboard\w*\b/.test(t) && !avoid.includes("skiing"))
    out.add("snowboarding");
  if (avoid.includes("outdoors")) {
    out.delete("nature");
    out.delete("hiking");
  }
  if (avoid.includes("alcohol")) {
    out.delete("wine");
    out.delete("beer");
  }
  if (avoid.includes("shopping")) out.delete("shopping");
  return [...out];
}

const MEAL_WORDS: readonly [RegExp, Meal][] = [
  [/\bbreakfast|brunch\b/, "breakfast"],
  [/\b(coffee|caf[eé])\b/, "coffee"],
  [/\blunch\b/, "lunch"],
  [/\b(dinner|supper)\b/, "dinner"],
  [/\b(apr[eè]s|happy hour)\b/, "apres"],
  [/\b(ice cream|dessert|hot chocolate|treat)\b/, "treat"],
];

export function mealsIn(text: string): { meals: Meal[]; skip: Meal[] } {
  const t = text.toLowerCase();
  const meals: Meal[] = [];
  const skip: Meal[] = [];
  for (const [re, meal] of MEAL_WORDS) {
    const m = re.exec(t);
    if (!m) continue;
    const before = t.slice(Math.max(0, m.index - 20), m.index);
    if (
      /\b(no|skip|without|not|already (had|ate)|we'?ll have (had|eaten))\b[^.,;]*$/.test(
        before,
      )
    )
      skip.push(meal);
    else meals.push(meal);
  }
  return { meals, skip };
}

export function moodsIn(text: string): Mood[] {
  const t = text.toLowerCase();
  const out: Mood[] = [];
  if (/\b(adventur\w*|thrill\w*|exciting|wild|epic|adrenaline)\b/.test(t))
    out.push("adventurous");
  if (/\b(relax\w*|chill|easy|slow|lazy|low[- ]key|laid[- ]back)\b/.test(t))
    out.push("relaxed");
  if (/\b(cozy|cosy|warm up|fireside|snug)\b/.test(t)) out.push("cozy");
  if (/\b(romantic|date|anniversary|honeymoon)\b/.test(t)) out.push("romantic");
  if (/\b(active|energetic|sporty|workout|tire (them|the kids) out)\b/.test(t))
    out.push("active");
  if (/\b(festive|christmas|holiday spirit)\b/.test(t)) out.push("festive");
  if (
    /\b(cheap|cheaper|cheapest|less money|budget|frugal|inexpensive|affordable|not spend much|save money)\b/.test(
      t,
    )
  )
    out.push("budget");
  return out;
}

/** "$200", "200 bucks", "$50 each", "under $30 a person", "free stuff only". */
export function budgetIn(text: string): PlanRequest["budget"] | undefined {
  const t = text.toLowerCase().replace(/,(?=\d{3})/g, "");
  const freeOnly =
    /\b(free (stuff|things|only|activities)|only free|for free|no money|without spending|spend nothing|zero budget)\b/.test(
      t,
    );
  const amount =
    /\$\s?(\d{1,6}(?:\.\d{1,2})?)|\b(\d{1,6})\s?(?:dollars|bucks|cad)\b|\bbudget (?:of|is)\s+\$?(\d{1,6})\b/.exec(
      t,
    );
  const value = amount
    ? Number(amount[1] ?? amount[2] ?? amount[3])
    : undefined;
  const per =
    amount &&
    /^\s*(each|per (person|head|kid|adult)|a (person|head)|apiece)\b/.test(
      t.slice(amount.index + amount[0].length),
    );
  const includes = [
    ...new Set(
      [
        ...t.matchAll(
          /\b(including|incl\.?|covers?|includes?|for)\s+([a-z ,&]{3,40})/g,
        ),
      ].flatMap((m) => mealsIn(m[2] ?? "").meals),
    ),
  ];
  if (value === undefined && !freeOnly) return undefined;
  return prune({
    ...(value !== undefined
      ? per
        ? { perPerson: value }
        : { total: value }
      : {}),
    ...(freeOnly && (value === undefined || value === 0)
      ? { freeOnly: true }
      : {}),
    ...(includes.length && value !== undefined ? { includes } : {}),
  });
}

/** Everything the rules can read from one sentence. */
export function readRequest(said: string, context: ReadContext): PlanRequest {
  const text = said.slice(0, 600);
  const lowered = text.toLowerCase();
  const brief = readBrief(text);
  const date = dateIn(text, context.today);
  const avoid = avoidsIn(text);
  const interests = interestsIn(text, avoid);
  const { meals, skip } = mealsIn(text);
  const moods = moodsIn(text);
  const party = partyIn(text);
  const budget = budgetIn(text);
  const town = townIn(lowered);
  const tonight = /\b(tonight|this evening|evening|after dinner)\b/.test(
    lowered,
  );
  const morning = /\b(this morning|morning)\b/.test(lowered);
  const afternoon = /\b(this afternoon|afternoon)\b/.test(lowered);
  const from =
    brief.startAt ??
    (tonight ? 17 * 60 : afternoon ? 13 * 60 : morning ? 9 * 60 : undefined);
  const to =
    brief.homeBy ??
    (morning && !afternoon
      ? 12 * 60
      : afternoon && !tonight
        ? 17 * 60
        : undefined);
  const cautions = (brief.cautions ?? [])
    .map((c) =>
      c
        .split(/ — | - |\. /)[0]!
        .trim()
        .toLowerCase(),
    )
    .filter(Boolean)
    .slice(0, 4);
  const shorter =
    /\b(shorter( day)?|less time|just a few hours|half a day|half-day)\b/.test(
      lowered,
    );
  return prune(
    withCommitments(
      {
        ...(date ? { date: date.date, dateSaid: date.said } : {}),
        ...(from !== undefined ? { from } : {}),
        ...(to !== undefined ? { to } : {}),
        ...(brief.hours !== undefined
          ? { hours: brief.hours }
          : shorter
            ? { hours: /half/.test(lowered) ? 4 : 3 }
            : {}),
        ...(party ? { party } : {}),
        ...(budget ? { budget } : {}),
        interests,
        avoid,
        meals,
        skipMeals: skip,
        indoorsAfter: indoorsAfterIn(text),
        moods,
        ...(town ? { place: town.id } : {}),
        ...(brief.withinMinutes !== undefined
          ? { maxDriveMinutes: brief.withinMinutes }
          : {}),
        ...(/\b(no car|walking distance|on foot|walk everywhere|without a car)\b/.test(
          lowered,
        )
          ? { walkOnly: true }
          : {}),
        cautions,
      },
      commitmentsIn(text),
      brief,
    ),
  );
}
