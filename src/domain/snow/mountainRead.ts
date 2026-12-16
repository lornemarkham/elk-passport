/**
 * **What Atlas says about a mountain, as Passport reads it (`mountain/1`, Atlas
 * ADR 132).**
 *
 * Atlas keeps two kinds of fact apart and so does this file. *Static* facts
 * (run names, difficulty, maps, services) are the resort's published words.
 * *Live* facts (snow, lifts open, the forecast) carry the time they were read
 * and a state Atlas computed: `fresh` (inside its 90 minute life), `stale`, or
 * `unavailable`. Passport's rules, from Atlas's contract:
 *
 * 1. A live number is always shown with when it was read. `stale` says
 *    "as of", never "now". `unavailable` says Atlas has no reading.
 * 2. `0 of 133 trails open` is the resort's own count. A run with no reading is
 *    unknown, not closed.
 * 3. Webcams, maps and menus are links to the resort. Atlas does not host them
 *    and neither does Passport.
 *
 * Nothing here fills a gap. A section Atlas did not answer is `null` and the
 * screen says so.
 */

export type LiveState = "fresh" | "stale" | "unavailable";

export interface LiveHead {
  readonly state: LiveState;
  readonly readAt?: string;
  readonly ageMinutes?: number;
}

/**
 * One lift or run, when Atlas names them individually (M1970). Atlas's
 * `mountain/1` has so far carried counts only; `items` is what Passport reads
 * the moment Atlas adds it (requested in the M1970 Atlas handoff), and the
 * page shows individual lifts and runs only when it is there.
 */
export interface LiveItem {
  readonly name: string;
  readonly status: "open" | "closed" | "hold" | "scheduled" | "unknown";
  /** Runs: green, blue, black, double-black, as Atlas states. */
  readonly difficulty?: string;
  /** Runs: the resort's grooming word, verbatim. */
  readonly grooming?: string;
  /** Lifts: the area it serves, verbatim. */
  readonly area?: string;
}

/** One named area of the mountain and what is open in it (Atlas `byArea`). */
export interface LiveArea {
  readonly name: string;
  readonly lifts?: OpenCount;
  readonly trails?: OpenCount;
}

export interface OpenCount {
  readonly open: number;
  readonly of: number;
  readonly items?: readonly LiveItem[];
}

export interface Report {
  readonly baseCm?: number;
  readonly overnightCm?: number;
  readonly last24hCm?: number;
  readonly last48hCm?: number;
  readonly last7dCm?: number;
  readonly seasonTotalCm?: number;
  readonly reportedAt?: string;
  readonly narrative: readonly string[];
}

export interface ForecastDay {
  readonly day: string;
  readonly highLow: string;
  readonly sky: string;
  readonly snowCm: number;
}

export interface LinkItem {
  readonly id: string;
  readonly title: string;
  readonly url: string;
  readonly note?: string;
}

export interface Webcam extends LinkItem {
  /** The picture's own Last-Modified, when Atlas checked it. */
  readonly lastModified?: string;
  readonly alive: boolean;
}

export interface TerrainSplit {
  readonly green: number;
  readonly blue: number;
  readonly black: number;
  readonly doubleBlack: number;
  readonly total: number;
}

export interface MountainToday {
  readonly name: string;
  readonly live: LiveHead & {
    readonly note?: string;
    readonly lifts?: OpenCount;
    readonly trails?: OpenCount;
    /** Lifts and runs open, area by area, when Atlas gives them. */
    readonly areas: readonly LiveArea[];
    readonly report?: Report;
    readonly forecast: readonly ForecastDay[];
  };
  readonly season?: {
    readonly label?: string;
    readonly alpineOpening?: string;
    readonly alpineClosing?: string;
    readonly nightSkiing?: string;
  };
  readonly facts: readonly { label: string; value: string }[];
  readonly terrain?: TerrainSplit;
  readonly parks: readonly { name: string; text: string }[];
  readonly maps: readonly LinkItem[];
  readonly webcams: readonly Webcam[];
}

export interface VillageEntry {
  readonly id: string;
  readonly name: string;
  readonly group: string;
  readonly subtype?: string;
  readonly km: number;
  readonly description: string;
  readonly menus: readonly { url: string; lastModified?: string }[];
  readonly page?: string;
}

export interface Village {
  readonly counts: Readonly<Record<string, number>>;
  readonly entries: readonly VillageEntry[];
}

export interface Directory {
  /** Resort pages by name: the resort's own words are linked, not copied. */
  readonly activities: readonly LinkItem[];
  readonly services: readonly LinkItem[];
}

type Json = Record<string, unknown>;
const obj = (v: unknown): Json | undefined =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Json) : undefined;
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown): string | undefined =>
  typeof v === "string" && v.trim() ? v : undefined;
const num = (v: unknown): number | undefined =>
  typeof v === "number" && Number.isFinite(v) ? v : undefined;
const httpUrl = (v: unknown): string | undefined => {
  const s = str(v);
  return s && /^https:\/\//i.test(s) ? s : undefined;
};

function liveHead(v: unknown): LiveHead {
  const o = obj(v);
  const s = o?.state;
  return {
    state: s === "fresh" || s === "stale" ? s : "unavailable",
    readAt: str(o?.readAt),
    ageMinutes: num(o?.ageMinutes),
  };
}

function openCount(v: unknown): OpenCount | undefined {
  const o = obj(v);
  const open = num(o?.open);
  const of = num(o?.of);
  if (open === undefined || of === undefined) return undefined;
  const items = liveItems(o?.items);
  return items.length ? { open, of, items } : { open, of };
}

const STATUS = new Set(["open", "closed", "hold", "scheduled"]);

function liveItems(v: unknown): LiveItem[] {
  return arr(v).flatMap((i) => {
    const x = obj(i);
    const name = str(x?.name);
    if (!name) return [];
    const st = str(x?.status)?.toLowerCase();
    return [
      {
        name,
        // A run with no reading is unknown, not closed (Atlas's rule 2).
        status: (st && STATUS.has(st) ? st : "unknown") as LiveItem["status"],
        difficulty: str(x?.difficulty),
        grooming: str(x?.grooming),
        area: str(x?.area),
      },
    ];
  });
}

function report(v: unknown): Report | undefined {
  const o = obj(v);
  if (!o) return undefined;
  return {
    baseCm: num(o.baseCm),
    overnightCm: num(o.overnightCm),
    last24hCm: num(o.last24hCm),
    last48hCm: num(o.last48hCm),
    last7dCm: num(o.last7dCm),
    seasonTotalCm: num(o.seasonTotalCm),
    reportedAt: str(o.reportedAt),
    narrative: arr(o.narrative).flatMap((l) => str(l) ?? []),
  };
}

function forecast(v: unknown): ForecastDay[] {
  return arr(v).flatMap((d) => {
    const o = obj(d);
    const day = str(o?.day);
    const sky = str(o?.sky);
    const highLow = str(o?.highLow);
    const snowCm = num(o?.snowCm);
    return day && sky && highLow && snowCm !== undefined
      ? [{ day, highLow, sky, snowCm }]
      : [];
  });
}

/** `/mountains/:id` (the overview) and, when it answered, `/webcams`. */
export function readMountain(
  overview: unknown,
  webcamsAnswer?: unknown,
): MountainToday | null {
  const o = obj(overview);
  if (!o || o.version !== "mountain/1") return null;
  const live = obj(o.live);
  const checks = new Map<string, string | undefined>();
  for (const w of arr(obj(webcamsAnswer)?.webcams)) {
    const c = obj(obj(w)?.check);
    const id = str(obj(w)?.id);
    if (id && c && num(c.status) === 200)
      checks.set(id, str(c.lastModified) ?? "");
  }
  const split = obj(obj(o.terrain)?.split);
  const season = obj(o.season);
  const total = num(split?.total);
  return {
    name: str(o.name) ?? "This mountain",
    live: {
      ...liveHead(live),
      note: str(live?.note),
      lifts: openCount(obj(live?.counts)?.lifts),
      trails: openCount(obj(live?.counts)?.trails),
      areas: arr(obj(live?.counts)?.byArea).flatMap((a) => {
        const x = obj(a);
        const name = str(x?.name);
        return name
          ? [
              {
                name,
                lifts: openCount(x?.lifts),
                trails: openCount(x?.trails),
              },
            ]
          : [];
      }),
      report: report(live?.report),
      forecast: forecast(live?.forecast),
    },
    season: season && {
      label: str(season.label),
      alpineOpening: str(season.alpineOpening),
      alpineClosing: str(season.alpineClosing),
      nightSkiing: str(season.nightSkiing),
    },
    facts: arr(o.facts).flatMap((f) => {
      const x = obj(f);
      const label = str(x?.label);
      const value = x?.value;
      return label && (typeof value === "number" || str(value))
        ? [{ label, value: String(value) }]
        : [];
    }),
    terrain:
      total === undefined
        ? undefined
        : {
            green: num(split?.green) ?? 0,
            blue: num(split?.blue) ?? 0,
            black: num(split?.black) ?? 0,
            doubleBlack: num(split?.["double-black"]) ?? 0,
            total,
          },
    parks: arr(o.parks).flatMap((p) => {
      const x = obj(p);
      const name = str(x?.name);
      return name ? [{ name, text: str(x?.statedText) ?? "" }] : [];
    }),
    maps: arr(o.maps).flatMap((m) => {
      const x = obj(m);
      const id = str(x?.id);
      const url = httpUrl(x?.url);
      const title = str(x?.title);
      return id && url && title
        ? [{ id, title, url, note: str(x?.season) }]
        : [];
    }),
    webcams: arr(o.webcams).flatMap((w) => {
      const x = obj(w);
      const id = str(x?.id);
      const url = httpUrl(x?.page);
      const title = str(x?.name);
      if (!id || !url || !title) return [];
      return [
        {
          id,
          title,
          url,
          alive: checks.has(id),
          lastModified: checks.get(id) || undefined,
        },
      ];
    }),
  };
}

/** `/village`: Atlas's Discovery records near the mountain, grouped. */
export function readVillage(answer: unknown): Village | null {
  const o = obj(answer);
  if (!o || o.version !== "mountain/1") return null;
  const counts: Record<string, number> = {};
  for (const [k, v] of Object.entries(obj(o.counts) ?? {}))
    if (num(v) !== undefined) counts[k] = v as number;
  return {
    counts,
    entries: arr(o.entries).flatMap((e) => {
      const x = obj(e);
      const id = str(x?.id);
      const name = str(x?.name);
      const group = str(x?.group);
      if (!id || !name || !group) return [];
      const dir = obj(x?.resortDirectory);
      return [
        {
          id,
          name,
          group,
          subtype: str(x?.subtype),
          km: num(x?.km) ?? 0,
          description: str(x?.description) ?? "",
          page: httpUrl(dir?.page),
          menus: arr(dir?.menus).flatMap((m) => {
            const url = httpUrl(obj(m)?.url);
            return url
              ? [{ url, lastModified: str(obj(m)?.lastModified) }]
              : [];
          }),
        },
      ];
    }),
  };
}

const ACTIVITY_LABEL: Record<string, string> = {
  skiingSnowboarding: "Skiing & snowboarding",
  crossCountry: "Cross-country skiing",
  iceSkating: "Ice skating",
  tubing: "Winter tubing",
  snowshoeing: "Snowshoeing",
  fatBiking: "Fat biking",
  nightSkiing: "Night skiing",
  snowCatTours: "Snow cat tours",
  ravenwood: "Ravenwood snowshoe dinner tours",
  guidedTours: "Guided mountain tours",
  miniSnowmobiles: "Mini snowmobiles",
  snowmobileTours: "Snowmobile tours",
  bearByway: "Bear Byway scavenger hunt",
  yoga: "Yoga",
  hockeyGames: "Hockey games",
};

const SERVICE_LABEL: Record<string, string> = {
  rentals: "Rentals",
  alpineRentals: "Alpine rentals",
  xcRentals: "Cross-country rentals",
  otherRentals: "Other rentals",
  lessons: "Lessons",
  privateLessons: "Private lessons",
  kidsGroupLessons: "Kids' group lessons",
  childrensPrograms: "Children's programs",
  adultPrograms: "Adult programs",
  repairs: "Repairs & tunes",
  evolve: "EVOLVE",
  gearGifts: "Gear & gifts",
  groceryLiquor: "Grocery & liquor",
  elevateSpa: "Elevate Spa",
  fitnessCentre: "Fitness centre",
  placesToStay: "Places to stay",
};

function directoryLinks(
  record: unknown,
  labels: Record<string, string>,
): LinkItem[] {
  return Object.entries(obj(record) ?? {}).flatMap(([id, v]) => {
    const x = obj(v);
    const url = httpUrl(x?.url);
    // An entry the resort has no page for is not a thing to link to.
    if (!url) return [];
    // The resort's first sentence, in its own words; never a paraphrase.
    const text = arr(x?.statedText).flatMap((t) => str(t) ?? [])[0];
    return [
      {
        id,
        title: labels[id] ?? id,
        url,
        note: text && !/\$\d/.test(text) ? firstSentence(text) : undefined,
      },
    ];
  });
}

function firstSentence(t: string): string {
  const m = /^.{20,220}?[.!?](\s|$)/.exec(t);
  return (m ? m[0] : t.slice(0, 200)).trim();
}

/** `/activities` and `/services`. */
export function readDirectory(
  activities: unknown,
  services: unknown,
): Directory {
  return {
    activities: directoryLinks(obj(activities)?.activities, ACTIVITY_LABEL),
    services: directoryLinks(obj(services)?.services, SERVICE_LABEL),
  };
}

/** A live reading's life (Atlas ADR 132: the `live` class, 90 minutes). */
export const LIVE_TTL_MINUTES = 90;

/**
 * The reading's state on Passport's own clock. Atlas judges freshness when it
 * answers, but an answer can sit in a cache: a reading Atlas called `fresh`
 * that is now past ninety minutes old is `stale` here too. Passport only ever
 * makes a reading older, never younger.
 */
export function liveStateNow(
  head: LiveHead,
  now: Date = new Date(),
): LiveState {
  if (head.state === "unavailable" || !head.readAt) return "unavailable";
  const at = Date.parse(head.readAt);
  if (Number.isNaN(at)) return "unavailable";
  if (head.state === "stale") return "stale";
  return now.getTime() - at > LIVE_TTL_MINUTES * 60_000 ? "stale" : "fresh";
}

/** "8 min ago", "3 h ago", "2 days ago": how old a reading is. */
export function ageText(readAt: string, now: Date = new Date()): string {
  const min = Math.max(
    0,
    Math.round((now.getTime() - Date.parse(readAt)) / 60_000),
  );
  if (min < 1) return "just now";
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  if (h < 48) return `${h} h ago`;
  return `${Math.round(h / 24)} days ago`;
}

/**
 * How a live reading is worded. `fresh` says when it was read and how long
 * ago, `stale` says "as of" and never "now", and `unavailable` says nothing
 * was read.
 */
export function readingLine(
  head: LiveHead,
  now: Date = new Date(),
  zone = "America/Vancouver",
): { kind: "live" | "stale" | "missing"; text: string } {
  const state = liveStateNow(head, now);
  if (state === "unavailable" || !head.readAt)
    return {
      kind: "missing",
      text: "Atlas has no reading from the resort right now.",
    };
  const when = new Intl.DateTimeFormat("en-CA", {
    timeZone: zone,
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(head.readAt));
  const age = ageText(head.readAt, now);
  return state === "fresh"
    ? { kind: "live", text: `Read from the resort at ${when} (${age}).` }
    : {
        kind: "stale",
        text: `As of ${when} (${age}). Not a current reading: check the resort's page before you go.`,
      };
}

/** "0 of 10 lifts" — the resort's own count, said as it counts. */
export const openText = (c: OpenCount | undefined, noun: string): string =>
  c ? `${c.open} of ${c.of} ${noun} open` : `${noun} status not read`;
