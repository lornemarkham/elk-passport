import { IDEAS, SHELVES, type ShelfKey } from "./catalogue";

/**
 * **Five boards a person builds from what surprised them.**
 *
 * A board item is either one of Passport's ideas (`idea`, by id) or a real
 * Atlas record (`atlas`, by id, with the name the person saw — the same
 * allowance `passport_october_things` has: it is a *person's* intention, so it
 * keeps its name if Atlas later retires the entity; the live facts always
 * come from the place page).
 *
 * This is the SAVE → SHAPE step of the loop (doctrine §2.6): an idea can be
 * given a day and a time (`planned`), turned into a Go Have a Day (`say`),
 * shared as a link, and exported to any calendar. A board never says a thing
 * was done; WANTED / PLANNED / DID / LOVED vocabulary (§15.14) is not decided
 * here, so `planned` is a fact about a scheduled slot and nothing more.
 *
 * Kept on the person's own device. Pure functions over plain data so the
 * arithmetic is tested without a browser.
 */
export type Item =
  | { readonly t: "idea"; readonly id: string }
  | { readonly t: "atlas"; readonly id: string; readonly title: string };

export interface Slot {
  /** `YYYY-MM-DD`, the person's own calendar day. */
  readonly on: string;
  /** `HH:MM`, 24 h. */
  readonly at: string;
  readonly minutes: number;
}

export interface Boards {
  readonly v: 1;
  readonly shelves: Readonly<Record<ShelfKey, readonly Item[]>>;
  /** Slots keyed by `keyOf(item)`. */
  readonly planned: Readonly<Record<string, Slot>>;
}

export const keyOf = (i: Item): string => `${i.t}:${i.id}`;

export const emptyBoards = (): Boards => ({
  v: 1,
  shelves: {
    learn: [],
    experience: [],
    explore: [],
    together: [],
    never: [],
  },
  planned: {},
});

const same = (a: Item, b: Item) => keyOf(a) === keyOf(b);

/** An item is on a shelf at most once; adding twice is a no-op. */
export function add(b: Boards, shelf: ShelfKey, item: Item): Boards {
  if (b.shelves[shelf].some((i) => same(i, item))) return b;
  return {
    ...b,
    shelves: { ...b.shelves, [shelf]: [...b.shelves[shelf], item] },
  };
}

/** Removing from the last shelf that holds it also forgets its slot. */
export function remove(b: Boards, shelf: ShelfKey, item: Item): Boards {
  const shelves = {
    ...b.shelves,
    [shelf]: b.shelves[shelf].filter((i) => !same(i, item)),
  };
  const stillHeld = SHELVES.some((s) =>
    shelves[s.key].some((i) => same(i, item)),
  );
  if (stillHeld) return { ...b, shelves };
  const planned = { ...b.planned };
  delete planned[keyOf(item)];
  return { ...b, shelves, planned };
}

export function shelvesHolding(b: Boards, item: Item): ShelfKey[] {
  return SHELVES.filter((s) => b.shelves[s.key].some((i) => same(i, item))).map(
    (s) => s.key,
  );
}

export const total = (b: Boards): number =>
  SHELVES.reduce((n, s) => n + b.shelves[s.key].length, 0);

export function schedule(b: Boards, item: Item, slot: Slot | null): Boards {
  const planned = { ...b.planned };
  if (slot) planned[keyOf(item)] = slot;
  else delete planned[keyOf(item)];
  return { ...b, planned };
}

export function validSlot(s: Partial<Slot>): s is Slot {
  return (
    typeof s.on === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(s.on) &&
    !Number.isNaN(Date.parse(`${s.on}T00:00:00Z`)) &&
    typeof s.at === "string" &&
    /^([01]\d|2[0-3]):[0-5]\d$/.test(s.at) &&
    typeof s.minutes === "number" &&
    s.minutes >= 15 &&
    s.minutes <= 24 * 60
  );
}

// ── Sharing ─────────────────────────────────────────────────────────────────

const b64 = {
  enc: (s: string) =>
    btoa(String.fromCharCode(...new TextEncoder().encode(s)))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, ""),
  dec: (s: string) => {
    const pad = s.replace(/-/g, "+").replace(/_/g, "/");
    const bin = atob(pad + "=".repeat((4 - (pad.length % 4)) % 4));
    return new TextDecoder().decode(
      Uint8Array.from(bin, (c) => c.charCodeAt(0)),
    );
  },
};

/**
 * **A board as a link.** Items only: slots are the person's own diary and are
 * not shared. Ideas travel as ids, Atlas records as id and name. Bounded, so a
 * link cannot be used to smuggle a page of text.
 */
export function encodeShare(b: Boards): string {
  const out: Record<string, (string | [string, string])[]> = {};
  for (const s of SHELVES) {
    const items = b.shelves[s.key].map((i) =>
      i.t === "idea"
        ? i.id
        : ([i.id, i.title.slice(0, 80)] as [string, string]),
    );
    if (items.length) out[s.key] = items;
  }
  return b64.enc(JSON.stringify(out));
}

const KNOWN = new Set(IDEAS.map((i) => i.id));

/** Never throws: a bad link is an empty board. Unknown ideas are dropped. */
export function decodeShare(code: string | undefined): Boards {
  let boards = emptyBoards();
  if (!code || code.length > 6000) return boards;
  try {
    const raw: unknown = JSON.parse(b64.dec(code));
    if (!raw || typeof raw !== "object") return boards;
    for (const s of SHELVES) {
      const list = (raw as Record<string, unknown>)[s.key];
      if (!Array.isArray(list)) continue;
      for (const x of list.slice(0, 60)) {
        if (typeof x === "string" && KNOWN.has(x))
          boards = add(boards, s.key, { t: "idea", id: x });
        else if (
          Array.isArray(x) &&
          typeof x[0] === "string" &&
          typeof x[1] === "string" &&
          /^[\w-]{1,80}$/.test(x[0])
        )
          boards = add(boards, s.key, {
            t: "atlas",
            id: x[0],
            title: x[1].slice(0, 80),
          });
      }
    }
  } catch {
    return emptyBoards();
  }
  return boards;
}

/** Read back what was stored; anything malformed is a fresh board. */
export function revive(json: string | null): Boards {
  if (!json) return emptyBoards();
  try {
    const raw = JSON.parse(json) as Partial<Boards>;
    let boards = emptyBoards();
    for (const s of SHELVES)
      for (const i of (raw.shelves?.[s.key] ?? []) as Item[]) {
        if (i?.t === "idea" && KNOWN.has(i.id)) boards = add(boards, s.key, i);
        else if (
          i?.t === "atlas" &&
          typeof i.id === "string" &&
          typeof i.title === "string"
        )
          boards = add(boards, s.key, { t: "atlas", id: i.id, title: i.title });
      }
    for (const [k, v] of Object.entries(raw.planned ?? {}))
      if (validSlot(v as Slot))
        boards = { ...boards, planned: { ...boards.planned, [k]: v as Slot } };
    return boards;
  } catch {
    return emptyBoards();
  }
}
