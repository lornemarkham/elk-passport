// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { carryPending, setPendingAsk } from "./pendingAsk";

afterEach(() => {
  document.body.innerHTML = "";
  setPendingAsk(null);
});

const form = () => {
  document.body.innerHTML = `<form>
    <input type="hidden" name="at" value="vernon" data-carry>
    <input type="text" name="ages" value="4, 7">
    <select name="budget"><option value="free" selected>free</option></select>
  </form>`;
  return document.querySelector("form")!;
};

const sent = (f: HTMLFormElement) =>
  new URLSearchParams(
    new FormData(f) as unknown as Record<string, string>,
  ).toString();

describe("More filters carries a still-loading choice (QA-e17a9bf39e8ebb2e)", () => {
  it("submits the pending When with the ages and free, then puts the form back", () => {
    const f = form();
    setPendingAsk("at=vernon&who=family&when=weekend");
    const restore = carryPending(f);
    expect(sent(f)).toBe("ages=4%2C+7&budget=free&at=vernon&when=weekend");
    restore();
    expect(sent(f)).toBe("at=vernon&ages=4%2C+7&budget=free");
  });

  it("leaves the form alone when nothing is loading", () => {
    const f = form();
    carryPending(f)();
    expect(sent(f)).toBe("at=vernon&ages=4%2C+7&budget=free");
  });
});
