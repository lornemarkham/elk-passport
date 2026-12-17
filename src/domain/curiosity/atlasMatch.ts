import type { Experience } from "@/domain/experience/types";
import { hasOwnPicture } from "@/domain/discovery/compose";
import type { Idea } from "./catalogue";

/**
 * **Which real Atlas records an idea can point at, and why.**
 *
 * Atlas has no Course, Instructor or Club entity yet (Atlas ADR 054 is
 * accepted and unbuilt): a club is an Organization, a class an Activity or an
 * Experience, and neither says "course". So this does not pretend to know what
 * a record *is*. It reads **Atlas's own words** — the title, the aliases, the
 * source's subtype and the short description — for the words an idea names,
 * and every match carries the word it matched (`evidence`) so the card can
 * say "Atlas's record says *welding*". Passport's judgement stays Passport's;
 * whether a record is a real course is Atlas's, and where Atlas says nothing
 * the card says it holds nothing.
 *
 * Pure, so the arithmetic is tested without Atlas.
 */
export interface AtlasMatch {
  readonly experience: Experience;
  /** The word of the idea that Atlas's own text contained. */
  readonly evidence: string;
  /** Where it was found: a title is a stronger claim than a description. */
  readonly in: "name" | "kind" | "description";
  readonly score: number;
}

export interface IdeaReading {
  readonly idea: Idea;
  /** The best few, strongest first. */
  readonly matches: readonly AtlasMatch[];
  /** How many Atlas records mention it in all. */
  readonly total: number;
}

/** A bed is asked for, never offered (doctrine §12). */
const LODGING =
  /\b(hotel|motel|resort|lodg(e|ing)|inn|b&b|bed and breakfast|campground|vacation rental|hostel)\b/i;

const escape = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const edge = (w: string) =>
  new RegExp(`(^|[^a-z0-9])${escape(w)}s?([^a-z0-9]|$)`, "i");

export function readIdea(
  idea: Idea,
  pool: readonly Experience[],
  keep = 4,
): IdeaReading {
  const patterns = idea.words.map((w) => ({ w, re: edge(w) }));
  const found: AtlasMatch[] = [];
  for (const e of pool) {
    if (e.subtype && LODGING.test(e.subtype)) continue;
    const name = [e.title, ...(e.aliases ?? [])].join(" · ");
    const kind = e.subtype ?? "";
    const text = e.shortDescription ?? "";
    let best: AtlasMatch | undefined;
    for (const { w, re } of patterns) {
      const hit: Pick<AtlasMatch, "in" | "score"> | undefined = re.test(name)
        ? { in: "name", score: 3 }
        : re.test(kind)
          ? { in: "kind", score: 2 }
          : re.test(text)
            ? { in: "description", score: 1 }
            : undefined;
      if (hit && (!best || hit.score > best.score))
        best = { experience: e, evidence: w, ...hit };
    }
    if (best) found.push(best);
  }
  found.sort(
    (a, b) =>
      b.score - a.score ||
      Number(hasOwnPicture(b.experience)) -
        Number(hasOwnPicture(a.experience)) ||
      a.experience.title.localeCompare(b.experience.title),
  );
  // One record shown once even when Atlas holds it twice (an identity defect
  // Atlas owns; hidden here, not fixed).
  const seen = new Set<string>();
  const unique = found.filter((m) => {
    const key = m.experience.title.trim().toLowerCase();
    return seen.has(key) ? false : (seen.add(key), true);
  });
  return { idea, matches: unique.slice(0, keep), total: unique.length };
}

export const readAll = (
  ideas: readonly Idea[],
  pool: readonly Experience[],
): IdeaReading[] => ideas.map((i) => readIdea(i, pool));
