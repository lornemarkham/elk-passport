import "server-only";
import { randomBytes } from "node:crypto";
import { insidersStore } from "@/lib/insiders/store";
import {
  EMPTY_STORIES,
  type StoriesDoc,
} from "@/domain/featured/offbeaten/stories";

/**
 * Where "Been there. Done that." keeps itself: one document per featured
 * experience in the Local Insider Network's compare-and-swap store, the same
 * store community suggestions use (already in production). No new table, no
 * migration, no new secret. Identity is `contributor()`'s account key.
 */
const key = (slug: string) => `otbp-stories:${slug}`;

export async function readStories(
  slug: string,
): Promise<{ doc: StoriesDoc; version: number }> {
  const stored = (await insidersStore().get([key(slug)])).get(key(slug));
  return stored
    ? { doc: stored.value as StoriesDoc, version: stored.version }
    : { doc: EMPTY_STORIES, version: 0 };
}

/** Apply a pure change to the latest document; retried when someone wrote first. */
export async function changeStories<T>(
  slug: string,
  fn: (doc: StoriesDoc) => { doc: StoriesDoc; result: T },
): Promise<T> {
  const store = insidersStore();
  for (let attempt = 0; attempt < 8; attempt++) {
    const { doc, version } = await readStories(slug);
    const { doc: next, result } = fn(doc);
    if (next === doc) return result;
    if (await store.put(key(slug), next, version)) return result;
  }
  throw new Error("stories: too many simultaneous changes");
}

export const newStoryId = () =>
  `bt-${randomBytes(6)
    .toString("base64url")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "x")}`;
