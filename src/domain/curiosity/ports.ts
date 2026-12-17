/**
 * **Integration points for ELK Learn (ELL) and ELK Calendar — and nothing
 * duplicated.**
 *
 * Passport finds the thing and helps a person decide to do it (DISCOVER →
 * COMMIT). Two other ELK products own what happens next, and each has a rule
 * Passport must respect:
 *
 * - **ELK Learn (ELL)** owns *capability*: whether a person is actually
 *   getting better. Its rules do not bend: output is not capability, personal
 *   learning records are private by default, and an agent's output is never
 *   the learner's capability. So Passport sends ELL **an intention, never a
 *   result** — "this person wants to learn welding, found via Passport" — and
 *   receives nothing back that Passport displays as progress. Passport keeps
 *   no skill level, no streak, no score.
 * - **ELK Calendar** owns *scheduling*. It is private and self-hosted (ELK
 *   Home) with Google sync switched off; it exposes no public API. Passport
 *   writes standard `.ics` (see `calendar.ts`), which it imports, and
 *   defines the port below for the day a real adapter is approved.
 *
 * Both ports are **interfaces with a visible "not connected" default**. A
 * handoff the other product has not agreed to is never faked: the UI says
 * "not connected yet" and offers the file or the link.
 *
 * Nothing here calls out. No secret, no network, no migration.
 */

/** What Passport may tell ELL: a want, with provenance. */
export interface LearningIntent {
  readonly kind: "learning-intent";
  readonly version: 1;
  /** Passport's idea id (`welding`) — a stable slug, not a free-text goal. */
  readonly ideaId: string;
  readonly title: string;
  /** Where the want came from, so ELL can show its own provenance. */
  readonly source: "passport:something-new";
  /** The Atlas records the person looked at; ELL may keep them as evidence of *exposure only*. */
  readonly atlas: readonly { readonly id: string; readonly name: string }[];
  /** ISO time the person said it. */
  readonly statedAt: string;
}

export interface LearningPort {
  readonly name: "ELK Learn";
  readonly connected: boolean;
  /** Resolves to where the person continues in ELL, or `null` if refused. */
  offer(intent: LearningIntent): Promise<{ readonly href: string } | null>;
}

/** What Passport may ask ELK Calendar to hold: a slot the person chose. */
export interface CalendarRequest {
  readonly kind: "calendar-request";
  readonly version: 1;
  readonly uid: string;
  readonly title: string;
  readonly on: string;
  readonly at: string;
  readonly minutes: number;
  readonly note: string;
  readonly url?: string;
}

export interface CalendarPort {
  readonly name: "ELK Calendar";
  readonly connected: boolean;
  put(request: CalendarRequest): Promise<{ readonly id: string } | null>;
}

/** The honest defaults: nothing is connected, so nothing pretends to be. */
export const notConnectedLearning: LearningPort = {
  name: "ELK Learn",
  connected: false,
  offer: async () => null,
};

export const notConnectedCalendar: CalendarPort = {
  name: "ELK Calendar",
  connected: false,
  put: async () => null,
};

export const learningIntentFor = (
  idea: { id: string; title: string },
  atlas: readonly { id: string; name: string }[],
  now: Date = new Date(),
): LearningIntent => ({
  kind: "learning-intent",
  version: 1,
  ideaId: idea.id,
  title: idea.title,
  source: "passport:something-new",
  atlas,
  statedAt: now.toISOString(),
});
