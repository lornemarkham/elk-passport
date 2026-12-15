import { describe, expect, it } from "vitest";
import { Refused } from "./actions";
import { EMPTY } from "./model";
import { dailyCounts, pagePath, parseReport } from "./report";

describe("page feedback", () => {
  it("keeps the path and drops the query and host", () => {
    expect(
      pagePath("https://gohaveaday.com/passport/x1?lat=50.1&lng=-119"),
    ).toBe("/passport/x1");
  });
  it("attributes christmas pages to christmas, everything else to gohaveaday", () => {
    expect(
      parseReport({ text: "Wrong hours", page: "/christmas/lights" })
        .experience,
    ).toBe("christmas");
    expect(
      parseReport({ text: "Wrong hours", page: "/discovery" }).experience,
    ).toBe("gohaveaday");
  });
  it("needs a few words and no personal data", () => {
    expect(() => parseReport({ text: "x", page: "/" })).toThrow(Refused);
    const s = parseReport({
      text: "Closed on Mondays",
      page: "/passport/a?q=me",
    });
    expect(s.location).toEqual({ text: "/passport/a" });
  });
  it("counts per day, from page feedback only", () => {
    const now = new Date("2026-12-14T10:00:00Z");
    const base = {
      location: { text: "/" },
      status: "pending",
      submittedBy: "k",
      updatedAt: "",
      trail: [],
      category: "other",
    } as const;
    const doc = {
      suggestions: [
        {
          ...base,
          id: "1",
          experience: "christmas",
          name: "Report: /christmas — x",
          submittedAt: "2026-12-14T01:00:00Z",
        },
        {
          ...base,
          id: "2",
          experience: "gohaveaday",
          name: "Idea: / — y",
          submittedAt: "2026-12-14T02:00:00Z",
        },
        {
          ...base,
          id: "3",
          experience: "gohaveaday",
          name: "A real venue",
          submittedAt: "2026-12-14T03:00:00Z",
        },
      ],
    } as never;
    const [today] = dailyCounts(doc, now, 2);
    expect(today).toMatchObject({
      total: 2,
      problems: 1,
      ideas: 1,
      byExperience: { christmas: 1, gohaveaday: 1 },
    });
    expect(dailyCounts(EMPTY, now, 1)[0].total).toBe(0);
  });
});
