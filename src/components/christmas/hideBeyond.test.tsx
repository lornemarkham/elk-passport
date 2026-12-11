// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { hideBeyond } from "./DiscoverControls";

afterEach(() => {
  document.body.innerHTML = "";
});

const cards = () => {
  document.body.innerHTML = `
    <article data-km="1.0" id="a"></article>
    <article data-km="14.0" id="b"></article>
    <article id="c"></article>`;
  return (id: string) => document.getElementById(id)!.style.display;
};

describe("hideBeyond (QA-ae4a7fae07d8f89c)", () => {
  it("holds back a 14 km card while 5 km loads, and shows it again after", () => {
    const shown = cards();
    const undo = hideBeyond(5, 30)!;
    expect(shown("a")).toBe("");
    expect(shown("b")).toBe("none");
    expect(shown("c")).toBe("");
    undo();
    expect(shown("b")).toBe("");
  });

  it("holds back a card that streams in after the choice", async () => {
    const shown = cards();
    const undo = hideBeyond(5, 30)!;
    const late = document.createElement("article");
    late.dataset.km = "21.0";
    late.id = "d";
    document.body.appendChild(late);
    await Promise.resolve();
    expect(shown("d")).toBe("none");
    undo();
    expect(shown("d")).toBe("");
  });

  it("does nothing for a wider or unchanged distance", () => {
    const shown = cards();
    expect(hideBeyond(50, 30)).toBeUndefined();
    expect(hideBeyond(30, 30)).toBeUndefined();
    expect(hideBeyond(undefined, 30)).toBeUndefined();
    expect(shown("b")).toBe("");
  });
});
