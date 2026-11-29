/**
 * **One set of things a person can do while discovering, whoever is asking.**
 *
 * Typing, speaking and tapping are three ways of saying the same thing, so
 * they arrive here as the same actions: a tap on a card's Save is
 * `{ kind: "save", id }`, and so is "save that" said out loud. Nothing
 * downstream knows or cares which it was.
 *
 * The set is the one the Lab brief names (M1183): SEARCH · FILTER · SAVE ·
 * REMOVE · COMPARE · EXPLORE · BUILD PLAN · MODIFY PLAN · GET DIRECTIONS, plus
 * `close`, which only puts a view away. It is deliberately not tied to one
 * experience: Christmas, Date Night, Snow Day and the Day Builder can hand
 * the same actions to the same engine (`session.ts`, `respond.ts`).
 *
 * An action names Atlas subjects by id and never by anything a model made up:
 * the interpreter resolves "the second one" or "the café" against what is on
 * screen, and an id it cannot resolve is not an action.
 */
export type Action =
  /** A sentence about what they want. Folded over the ones before it. */
  | {
      readonly kind: "search";
      readonly said: string;
      /** "Near there": measure from this subject rather than from them. */
      readonly near?: string;
    }
  /** A change to the circle or the kind of thing, leaving the rest alone. */
  | {
      readonly kind: "filter";
      readonly closer?: true;
      readonly further?: true;
      readonly walking?: true;
      readonly indoor?: true;
      readonly outdoor?: true;
      readonly cheaper?: true;
      /** "Not that one" — out of this session's answers. */
      readonly exclude?: string;
    }
  | { readonly kind: "save"; readonly id: string }
  | { readonly kind: "remove"; readonly id: string }
  | { readonly kind: "compare"; readonly ids: readonly string[] }
  | { readonly kind: "explore"; readonly id: string }
  /**
   * Make an evening or a day. `ids` are the places to build it around (the
   * saved ones, or the ones compared); `said` carries the constraints —
   * "pick her up at 4, home by 10".
   */
  | {
      readonly kind: "build-plan";
      readonly said?: string;
      readonly ids?: readonly string[];
    }
  /** "Dinner first", "make it cheaper", "drop the second stop", "add that". */
  | {
      readonly kind: "modify-plan";
      readonly said: string;
      readonly add?: string;
    }
  | { readonly kind: "directions"; readonly id: string }
  /**
   * Something they said that is worth remembering and is not yet a request —
   * "my niece is five". Kept in the conversation, searches nothing. Never
   * comes from a tap; the dialogue policy (`dialogue.ts`) makes it.
   */
  | { readonly kind: "note"; readonly said: string }
  | {
      readonly kind: "close";
      readonly what: "explore" | "compare" | "plan";
    };

export type ActionKind = Action["kind"];

/** The brief's names for the actions, for the Lab's own screen and the docs. */
export const ACTION_NAMES: Readonly<Record<ActionKind, string>> = {
  search: "SEARCH",
  filter: "FILTER",
  save: "SAVE",
  remove: "REMOVE",
  compare: "COMPARE",
  explore: "EXPLORE",
  "build-plan": "BUILD PLAN",
  "modify-plan": "MODIFY PLAN",
  directions: "GET DIRECTIONS",
  note: "REMEMBER",
  close: "CLOSE",
};

const ID = /^[\w.:-]{1,80}$/;
const text = (v: unknown, max = 600): v is string =>
  typeof v === "string" && v.trim().length > 0 && v.length <= max;
const id = (v: unknown): v is string => typeof v === "string" && ID.test(v);

/**
 * **An action from outside, checked.** A tap arrives from the browser as
 * JSON; anything that is not exactly one of the shapes above is dropped,
 * never repaired.
 */
export function parseAction(raw: unknown): Action | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const a = raw as Record<string, unknown>;
  switch (a.kind) {
    case "search":
      return text(a.said)
        ? {
            kind: "search",
            said: a.said.trim(),
            ...(id(a.near) ? { near: a.near } : {}),
          }
        : undefined;
    case "filter": {
      const flags = [
        "closer",
        "further",
        "walking",
        "indoor",
        "outdoor",
        "cheaper",
      ] as const;
      const out: Record<string, unknown> = { kind: "filter" };
      for (const f of flags) if (a[f] === true) out[f] = true;
      if (id(a.exclude)) out.exclude = a.exclude;
      return Object.keys(out).length > 1
        ? (out as unknown as Action)
        : undefined;
    }
    case "save":
    case "remove":
    case "explore":
    case "directions":
      return id(a.id) ? { kind: a.kind, id: a.id } : undefined;
    case "compare":
      return Array.isArray(a.ids) && a.ids.every(id) && a.ids.length >= 2
        ? { kind: "compare", ids: [...new Set(a.ids as string[])].slice(0, 4) }
        : undefined;
    case "build-plan":
      return {
        kind: "build-plan",
        ...(text(a.said) ? { said: a.said.trim() } : {}),
        ...(Array.isArray(a.ids) && a.ids.every(id)
          ? { ids: (a.ids as string[]).slice(0, 6) }
          : {}),
      };
    case "modify-plan":
      return text(a.said) || id(a.add)
        ? {
            kind: "modify-plan",
            said: text(a.said) ? a.said.trim() : "add it",
            ...(id(a.add) ? { add: a.add } : {}),
          }
        : undefined;
    case "close":
      return a.what === "explore" || a.what === "compare" || a.what === "plan"
        ? { kind: "close", what: a.what }
        : undefined;
    default:
      return undefined;
  }
}
