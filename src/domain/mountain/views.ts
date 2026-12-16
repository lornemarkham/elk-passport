/**
 * **The categories of a mountain page** (M1975). One page, one panel at a
 * time: a visitor chooses what they are deciding (coffee, lunch, lifts…) and
 * sees only that, with the date and the day they are building kept above it.
 *
 * Pure. The address carries the view (`?view=coffee`) so a view can be sent
 * to the person you are going with, and so the page is whole with no script.
 */
export const VIEWS = [
  { id: "plan", label: "My day", icon: "🗓️" },
  { id: "snow", label: "Conditions", icon: "❄️" },
  { id: "lifts", label: "Lifts & runs", icon: "🚡" },
  { id: "coffee", label: "Coffee", icon: "☕" },
  { id: "lunch", label: "Lunch", icon: "🍽️" },
  { id: "apres", label: "Après & music", icon: "🍻" },
  { id: "events", label: "Events", icon: "🎟️" },
  { id: "do", label: "Lessons & fun", icon: "🎿" },
  { id: "stay", label: "Stay", icon: "🛏️" },
  { id: "nearby", label: "Nearby", icon: "🧭" },
  { id: "map", label: "Map", icon: "📍" },
  { id: "crew", label: "Crew", icon: "👯" },
] as const;

export type ViewId = (typeof VIEWS)[number]["id"];

export const DEFAULT_VIEW: ViewId = "plan";

const IDS = new Set<string>(VIEWS.map((v) => v.id));

/** A view from the address; anything unknown is the day itself. */
export function resolveView(param: string | undefined | null): ViewId {
  return param && IDS.has(param) ? (param as ViewId) : DEFAULT_VIEW;
}

/** Older section anchors (`#eat`, `#lifts`…) still land on the right panel. */
const ANCHOR: Record<string, ViewId> = {
  top: "plan",
  day: "plan",
  plan: "plan",
  today: "snow",
  report: "snow",
  lifts: "lifts",
  on: "events",
  do: "do",
  eat: "coffee",
  stay: "stay",
  ready: "nearby",
  beyond: "nearby",
  offbeat: "nearby",
  map: "map",
  crew: "crew",
  sesh: "crew",
};

export function viewForAnchor(hash: string): ViewId | undefined {
  const id = hash.replace(/^#/, "");
  return IDS.has(id) ? (id as ViewId) : ANCHOR[id];
}

/**
 * **A sentence, read to the panel that answers it** — deterministic, no model.
 * "Coffee before first chair" is the Coffee panel; "should we stay Friday
 * night" is Stay. Anything else is for Discovery, which holds the answer to the
 * mountain. Order matters: the more specific word wins.
 */
const RULES: readonly [RegExp, ViewId][] = [
  [
    /\b(stay|stays|hotel|bulldog|overnight|friday night|sleep|lodging|lodge|accommodation|book a room|room)\b/i,
    "stay",
  ],
  [/\b(christmas tree|cut a tree|tree)\b/i, "nearby"],
  [/\b(coffee|breakfast|bakery|espresso|latte|caf[eé]|brunch)\b/i, "coffee"],
  [
    /\b(apr[eè]s|pub|pubs|beer|bar|drinks?|live music|band|music|long john'?s?|friends)\b/i,
    "apres",
  ],
  [/\b(lunch|restaurants?|dinner|pizza|burgers?|eat|hungry|food)\b/i, "lunch"],
  [
    /\b(lifts?|runs?|terrain|trails?|groom(ed|ing)?|gondola|chair ?lifts?)\b/i,
    "lifts",
  ],
  [/\b(snow|conditions?|weather|forecast|powder|base|temperature)\b/i, "snow"],
  [/\b(events?|tonight|what'?s on|markets?|shows?|fireworks)\b/i, "events"],
  [
    /\b(lessons?|learn|kids?|tubing|skat(e|ing)|nordic|snowshoe(ing)?|activit(y|ies)|ski school)\b/i,
    "do",
  ],
  [/\b(map|where is|directions?)\b/i, "map"],
  [/\b(crew|challenge|sesh)\b/i, "crew"],
];

export function routeAsk(sentence: string): ViewId | null {
  const s = sentence.trim();
  if (!s) return null;
  for (const [re, view] of RULES) if (re.test(s)) return view;
  return null;
}

/** The address of a view on a date, keeping the page's own path. */
export function viewHref(path: string, view: ViewId, date?: string): string {
  const q = new URLSearchParams();
  if (date) q.set("date", date);
  if (view !== DEFAULT_VIEW) q.set("view", view);
  const s = q.toString();
  return s ? `${path}?${s}` : path;
}
