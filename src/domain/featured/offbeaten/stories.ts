/**
 * **"Been there. Done that."** — the first human contribution on a featured
 * Off the Beaten Path experience (HUM-07 pilot, text only; photos and video
 * are phase two).
 *
 * One entry per signed-in person per experience: they record that they did it,
 * may add their own words and a date, and choose whether to share. Private is
 * the default. Shared words are public at once only from an administrator;
 * everyone else's wait for review, like every other contribution (doctrine §12).
 * Nothing is invented: an entry exists only because a person made it.
 */

export const MAX_TEXT = 1200;
export const MIN_SHARED_TEXT = 10;
export const MAX_NAME = 40;

export type StoryStatus = "private" | "pending" | "published" | "hidden";

export interface Story {
  readonly id: string;
  readonly slug: string;
  /** Keyed hash of the account; never an email. */
  readonly authorKey: string;
  /** What the person chose to be called if they share. */
  readonly name: string;
  readonly text: string;
  /** YYYY-MM-DD, optional. */
  readonly doneOn: string | null;
  readonly share: boolean;
  readonly status: StoryStatus;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface StoriesDoc {
  readonly stories: readonly Story[];
}
export const EMPTY_STORIES: StoriesDoc = { stories: [] };

export class StoryRefused extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}

export interface StoryInput {
  readonly name?: unknown;
  readonly text?: unknown;
  readonly doneOn?: unknown;
  readonly share?: unknown;
}

const clean = (s: string) => s.replace(/\s+\n/g, "\n").trim();

/** Today as YYYY-MM-DD, for the "not in the future" check. */
const isoDay = (d: Date) => d.toISOString().slice(0, 10);

export function validDay(value: unknown, now = new Date()): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    throw new StoryRefused("Use a date like 2026-03-14, or leave it blank.");
  const d = new Date(`${value}T12:00:00Z`);
  if (Number.isNaN(d.getTime()) || isoDay(d) !== value)
    throw new StoryRefused("That date doesn't exist.");
  if (value < "2000-01-01")
    throw new StoryRefused("That date looks too far back.");
  // A day ahead of UTC covers every time zone.
  if (value > isoDay(new Date(now.getTime() + 86_400_000)))
    throw new StoryRefused("You can only record something you've done.");
  return value;
}

/** Validate what a person typed. Throws `StoryRefused` in plain words. */
export function readInput(input: StoryInput, now = new Date()) {
  const text =
    typeof input.text === "string" ? clean(input.text.slice(0, 5000)) : "";
  if (text.length > MAX_TEXT)
    throw new StoryRefused(`Keep it under ${MAX_TEXT} characters.`);
  const share = input.share === true;
  if (share && text.length < MIN_SHARED_TEXT)
    throw new StoryRefused(
      "To share publicly, write a sentence or two about it first.",
    );
  const name =
    typeof input.name === "string"
      ? input.name.replace(/\s+/g, " ").trim().slice(0, MAX_NAME)
      : "";
  if (share && !name)
    throw new StoryRefused("Say what name to show next to your words.");
  return { text, share, name, doneOn: validDay(input.doneOn, now) };
}

/** Insert or replace this person's one entry. Pure. */
export function upsertStory(
  doc: StoriesDoc,
  args: {
    slug: string;
    authorKey: string;
    id: string;
    input: StoryInput;
    isAdmin: boolean;
    now?: Date;
  },
): { doc: StoriesDoc; story: Story } {
  const now = args.now ?? new Date();
  const v = readInput(args.input, now);
  const existing = doc.stories.find((s) => s.authorKey === args.authorKey);
  // Re-sharing words that were hidden by a reviewer waits for review again,
  // unless the reviewer is the author.
  const status: StoryStatus = !v.share
    ? "private"
    : args.isAdmin
      ? "published"
      : existing?.status === "published" && existing.text === v.text
        ? "published"
        : "pending";
  const story: Story = {
    id: existing?.id ?? args.id,
    slug: args.slug,
    authorKey: args.authorKey,
    name: v.name,
    text: v.text,
    doneOn: v.doneOn,
    share: v.share,
    status,
    createdAt: existing?.createdAt ?? now.toISOString(),
    updatedAt: now.toISOString(),
  };
  const stories = existing
    ? doc.stories.map((s) => (s === existing ? story : s))
    : [...doc.stories, story];
  return { doc: { stories }, story };
}

export function removeStory(
  doc: StoriesDoc,
  authorKey: string,
): { doc: StoriesDoc; removed: boolean } {
  const stories = doc.stories.filter((s) => s.authorKey !== authorKey);
  return stories.length === doc.stories.length
    ? { doc, removed: false }
    : { doc: { stories }, removed: true };
}

/** Administrator decision on someone's shared words. */
export function moderate(
  doc: StoriesDoc,
  id: string,
  action: "publish" | "hide",
  now = new Date(),
): { doc: StoriesDoc; found: boolean } {
  const target = doc.stories.find((s) => s.id === id && s.share);
  if (!target) return { doc, found: false };
  const status: StoryStatus = action === "publish" ? "published" : "hidden";
  return {
    found: true,
    doc: {
      stories: doc.stories.map((s) =>
        s === target ? { ...s, status, updatedAt: now.toISOString() } : s,
      ),
    },
  };
}

/** What anybody may read: shared, reviewed words only, never the author key. */
export interface PublicStory {
  readonly id: string;
  readonly name: string;
  readonly text: string;
  readonly doneOn: string | null;
}
export function publishedStories(doc: StoriesDoc): PublicStory[] {
  return doc.stories
    .filter((s) => s.share && s.status === "published" && s.text)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map(({ id, name, text, doneOn }) => ({ id, name, text, doneOn }));
}

/** The author's own entry, to edit. */
export interface MyStory extends PublicStory {
  readonly share: boolean;
  readonly status: StoryStatus;
}
export function myStory(doc: StoriesDoc, authorKey: string): MyStory | null {
  const s = doc.stories.find((x) => x.authorKey === authorKey);
  return s
    ? {
        id: s.id,
        name: s.name,
        text: s.text,
        doneOn: s.doneOn,
        share: s.share,
        status: s.status,
      }
    : null;
}

/** For the reviewer: shared words waiting. */
export function pendingStories(doc: StoriesDoc): PublicStory[] {
  return doc.stories
    .filter((s) => s.share && s.status === "pending")
    .map(({ id, name, text, doneOn }) => ({ id, name, text, doneOn }));
}
