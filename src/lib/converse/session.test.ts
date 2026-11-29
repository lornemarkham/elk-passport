import { describe, expect, it } from "vitest";
import { parseAction } from "./actions";
import { EMPTY, parseState, reduce } from "./session";
import { forReader } from "./interpret";

describe("what arrives from a browser is checked, never repaired", () => {
  it("drops an action that is not exactly one of the shapes", () => {
    expect(parseAction({ kind: "save", id: "abc-123" })).toEqual({
      kind: "save",
      id: "abc-123",
    });
    expect(parseAction({ kind: "save", id: "<script>" })).toBeUndefined();
    expect(parseAction({ kind: "delete-everything" })).toBeUndefined();
    expect(parseAction({ kind: "compare", ids: ["a"] })).toBeUndefined();
    expect(parseAction({ kind: "filter" })).toBeUndefined();
    expect(parseAction({ kind: "filter", closer: true, extra: 1 })).toEqual({
      kind: "filter",
      closer: true,
    });
  });

  it("keeps the good fields of a tampered session and drops the rest", () => {
    const s = parseState({
      said: ["hot chocolate", 42, "x".repeat(700)],
      saved: ["a", "b", "../etc"],
      radiusKm: 9999,
      here: { lat: 50.26712, lng: -119.27234 },
      townId: "Vernon; drop table",
      readings: {
        "not said": { said: "not said" },
        "hot chocolate": { said: "hot chocolate", near: true },
      },
    });
    expect(s.said).toEqual(["hot chocolate"]);
    expect(s.saved).toEqual(["a", "b"]);
    expect(s.radiusKm).toBeUndefined();
    expect(s.here).toEqual({ lat: 50.267, lng: -119.272 });
    expect(s.townId).toBeUndefined();
    expect(Object.keys(s.readings ?? {})).toEqual(["hot chocolate"]);
  });
});

describe("the session's rules", () => {
  it("saving never removes anything; removing takes it out of the plan too", () => {
    let s = reduce(EMPTY, { kind: "save", id: "a" });
    s = reduce(s, { kind: "save", id: "b" });
    s = reduce(s, { kind: "build-plan", ids: ["a", "b"] });
    s = reduce(s, { kind: "remove", id: "a" });
    expect(s.saved).toEqual(["b"]);
    expect(s.plan?.keep).toEqual(["b"]);
  });
  it("'start over' forgets the conversation and the filters, not what was saved", () => {
    let s = reduce(EMPTY, { kind: "search", said: "hot chocolate" });
    s = reduce(s, { kind: "filter", indoor: true, cheaper: true });
    s = reduce(s, { kind: "save", id: "a" });
    s = reduce(s, { kind: "search", said: "start over, something outside" });
    expect(s.said).toEqual(["start over, something outside"]);
    expect(s.indoor).toBeUndefined();
    expect(s.cheaper).toBeUndefined();
    expect(s.saved).toEqual(["a"]);
  });
});

describe("words the readers misread are put right", () => {
  it.each([
    ["Nothing outdoors", "indoors"],
    ["I'm picking her up at 4pm", "I'm start at 4pm"],
    ["Find something Christmassy", "Find something Christmas"],
    ["she doesn't like being cold", "she somewhere warm"],
  ])("%s", (said, read) => expect(forReader(said)).toBe(read));
});
