import type { Submission } from "./actions";
import { Refused } from "./actions";
import { EXPERIENCE_RE, type SuggestionsDoc } from "./model";

/**
 * **Report a problem / suggest something, from any page** (rapid-growth
 * policy §8, RG-8). It lands in the one community queue
 * (`domain/contributions`) as a pending item the administrator already
 * reviews, so it routes like any other finding and nothing is invented. What
 * is recorded: the page path (never a query string, which can carry a place),
 * the experience, and the words. **No name, email or location is asked.**
 */

/** Every report's name starts with this; the daily count reads it back. */
export const REPORT_PREFIX = "Report: ";
export const SUGGESTION_PREFIX = "Idea: ";

const clean = (v: unknown, max: number): string | undefined => {
  if (typeof v !== "string") return undefined;
  const t = v.replace(/\s+/g, " ").trim();
  return t ? t.slice(0, max) : undefined;
};

/** The path of a page: `/passport/abc`, never the query or the host. */
export function pagePath(v: unknown): string {
  const raw = clean(v, 300) ?? "/";
  const path = raw.replace(/^https?:\/\/[^/]+/i, "").split(/[?#]/)[0];
  return path.startsWith("/") ? path : `/${path}`;
}

/** The experience a path belongs to, so the count can be read per product. */
export function experienceOf(path: string): string {
  const first = path.split("/")[1] ?? "";
  if (first === "christmas") return "christmas";
  return "gohaveaday";
}

export function parseReport(body: Record<string, unknown>): Submission {
  const text = clean(body.text, 1000);
  if (!text || text.length < 4)
    throw new Refused("Tell us a little about it — a few words is plenty.");
  if ((text.match(/https?:\/\/|www\./gi)?.length ?? 0) > 1)
    throw new Refused("Keep it to words — no links, please.");
  const kind = body.kind === "suggestion" ? "suggestion" : "problem";
  const path = pagePath(body.page);
  const given = clean(body.experience, 32)?.toLowerCase();
  const experience =
    given && EXPERIENCE_RE.test(given) ? given : experienceOf(path);
  return {
    experience,
    category: "other",
    // The words are in the name too, so two different reports about one page
    // from one person are not taken for a retry (`ownRepeat`).
    name: `${kind === "problem" ? REPORT_PREFIX : SUGGESTION_PREFIX}${path.slice(0, 60)} — ${text.slice(0, 40)}`,
    location: { text: path },
    description: text,
  };
}

export interface DayCount {
  readonly day: string;
  readonly total: number;
  readonly problems: number;
  readonly ideas: number;
  readonly byExperience: Readonly<Record<string, number>>;
}

/**
 * **Feedback received per UTC day**, newest first, for the last `days` days
 * (today included). Counts only items sent through the page-feedback path.
 * No ids, words, paths or keys.
 */
export function dailyCounts(
  doc: SuggestionsDoc,
  now: Date,
  days = 14,
): DayCount[] {
  const out: DayCount[] = [];
  for (let i = 0; i < days; i++) {
    const day = new Date(now.getTime() - i * 86_400_000)
      .toISOString()
      .slice(0, 10);
    const mine = doc.suggestions.filter(
      (s) =>
        s.submittedAt.slice(0, 10) === day &&
        (s.name.startsWith(REPORT_PREFIX) ||
          s.name.startsWith(SUGGESTION_PREFIX)),
    );
    const byExperience: Record<string, number> = {};
    for (const s of mine)
      byExperience[s.experience] = (byExperience[s.experience] ?? 0) + 1;
    out.push({
      day,
      total: mine.length,
      problems: mine.filter((s) => s.name.startsWith(REPORT_PREFIX)).length,
      ideas: mine.filter((s) => s.name.startsWith(SUGGESTION_PREFIX)).length,
      byExperience,
    });
  }
  return out;
}
