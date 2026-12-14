import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { OctoberReadNote, octoberReadVia } from "./ReadNote";

describe("OctoberReadNote", () => {
  it("prints the note hidden, and a probe reads it back", () => {
    const via = 'direct in 28.1 s, pieces from "two" fills & more';
    const html = renderToStaticMarkup(<OctoberReadNote via={via} />);
    expect(html).toContain("hidden");
    expect(octoberReadVia(`<main>${html}</main>`)).toBe(via);
  });

  it("prints nothing without a note, as off Vercel", () => {
    expect(renderToStaticMarkup(<OctoberReadNote />)).toBe("");
    expect(octoberReadVia("<main></main>")).toBeUndefined();
  });
});
