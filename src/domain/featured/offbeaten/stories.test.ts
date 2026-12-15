import { describe, expect, it } from "vitest";
import {
  EMPTY_STORIES,
  StoryRefused,
  moderate,
  myStory,
  pendingStories,
  publishedStories,
  removeStory,
  upsertStory,
} from "./stories";

const NOW = new Date("2026-12-15T12:00:00Z");
const base = { slug: "avaware", authorKey: "k1", id: "s1", now: NOW };
const words = "Brad made two days in the snow feel safe and fun.";

describe("Been there. Done that.", () => {
  it("records a completion privately, with no words needed", () => {
    const { story, doc } = upsertStory(EMPTY_STORIES, {
      ...base,
      isAdmin: false,
      input: {},
    });
    expect(story.status).toBe("private");
    expect(publishedStories(doc)).toEqual([]);
    expect(myStory(doc, "k1")?.share).toBe(false);
  });

  it("refuses to share nothing, or without a name, or a future date", () => {
    const go = (input: object) => () =>
      upsertStory(EMPTY_STORIES, { ...base, isAdmin: false, input });
    expect(go({ share: true, name: "Lo" })).toThrow(StoryRefused);
    expect(go({ share: true, text: words })).toThrow(/name/);
    expect(go({ doneOn: "2027-06-01" })).toThrow(/done/);
    expect(go({ doneOn: "2026-02-30" })).toThrow(/exist/);
    expect(go({ text: "x".repeat(1300) })).toThrow(/under/);
  });

  it("holds a stranger's shared words for review, publishes an administrator's", () => {
    const a = upsertStory(EMPTY_STORIES, {
      ...base,
      isAdmin: false,
      input: { share: true, name: "Sam", text: words, doneOn: "2026-03-01" },
    });
    expect(a.story.status).toBe("pending");
    expect(publishedStories(a.doc)).toEqual([]);
    expect(pendingStories(a.doc)).toHaveLength(1);
    const shown = moderate(a.doc, "s1", "publish", NOW).doc;
    expect(publishedStories(shown)[0]).toEqual({
      id: "s1",
      name: "Sam",
      text: words,
      doneOn: "2026-03-01",
    });
    const b = upsertStory(EMPTY_STORIES, {
      ...base,
      authorKey: "k2",
      id: "s2",
      isAdmin: true,
      input: { share: true, name: "Lorne", text: words },
    });
    expect(publishedStories(b.doc)).toHaveLength(1);
  });

  it("editing published words sends them back for review; unsharing makes them private", () => {
    const first = upsertStory(EMPTY_STORIES, {
      ...base,
      isAdmin: false,
      input: { share: true, name: "Sam", text: words },
    });
    const live = moderate(first.doc, "s1", "publish").doc;
    const same = upsertStory(live, {
      ...base,
      id: "zz",
      isAdmin: false,
      input: { share: true, name: "Sam", text: words, doneOn: "2026-03-02" },
    });
    expect(same.story.status).toBe("published");
    expect(same.story.id).toBe("s1");
    const edited = upsertStory(same.doc, {
      ...base,
      isAdmin: false,
      input: { share: true, name: "Sam", text: words + " Go in March." },
    });
    expect(edited.story.status).toBe("pending");
    const priv = upsertStory(edited.doc, {
      ...base,
      isAdmin: false,
      input: { share: false, name: "Sam", text: words },
    });
    expect(priv.story.status).toBe("private");
    expect(publishedStories(priv.doc)).toEqual([]);
  });

  it("removes only the author's own entry and never exposes the author key", () => {
    const a = upsertStory(EMPTY_STORIES, {
      ...base,
      isAdmin: true,
      input: { share: true, name: "Lorne", text: words },
    });
    expect(JSON.stringify(publishedStories(a.doc))).not.toContain("k1");
    expect(removeStory(a.doc, "other").removed).toBe(false);
    const gone = removeStory(a.doc, "k1");
    expect(gone.removed).toBe(true);
    expect(publishedStories(gone.doc)).toEqual([]);
  });
});
