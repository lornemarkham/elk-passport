import { describe, expect, it } from "vitest";
import { shareProps } from "./share";
import { inviteKindLabel, inviteTitle } from "./inviteCard";
import robots from "@/app/robots";
import { siteVerification } from "./site";

describe("share events carry a closed set, never an id", () => {
  it("names an adventure by its declared kind, anything else as other", () => {
    expect(shareProps("adventure", "snow-day")).toEqual({
      surface: "adventure",
      kind: "snow-day",
    });
    expect(shareProps("adventure", "my secret title")).toEqual({
      surface: "adventure",
      kind: "other",
    });
    expect(shareProps("adventure", null).kind).toBe("other");
    expect(shareProps("board")).toEqual({ surface: "board", kind: "board" });
  });
});

describe("an invitation's card says the kind and nothing else", () => {
  it("uses the kind's label, a day out for the generic day, none if unknown", () => {
    expect(inviteKindLabel("snow-day")).toBe("Snow Day");
    expect(inviteKindLabel("day")).toBe("day out");
    expect(inviteKindLabel("nonsense")).toBeNull();
    expect(inviteTitle("Snow Day")).toBe("Join a Snow Day on Go Have a Day");
    expect(inviteTitle(null)).toBe("Join an adventure on Go Have a Day");
  });
});

describe("robots", () => {
  const { rules } = robots();
  const list = Array.isArray(rules) ? rules : [rules];
  it("keeps every crawler out of invitations and private pages", () => {
    const all = list.find((r) => r.userAgent === "*")!;
    expect(all.disallow).toEqual(
      expect.arrayContaining(["/invite/", "/adventures", "/api/"]),
    );
  });
  it("lets link-preview fetchers draw an invitation card, and nothing else private", () => {
    const preview = list.find((r) => Array.isArray(r.userAgent))!;
    expect(preview.allow).toEqual(
      expect.arrayContaining(["/adventures/join/", "/invite/"]),
    );
    expect(preview.disallow).toEqual(
      expect.arrayContaining(["/adventures", "/account", "/api/", "/boards"]),
    );
    expect(preview.disallow).not.toContain("/invite/");
  });
});

describe("search engine ownership tags", () => {
  it("renders nothing until a token is set", () => {
    expect(siteVerification({})).toBeUndefined();
  });
  it("renders Google's and Bing's own tag names", () => {
    expect(
      siteVerification({
        GOOGLE_SITE_VERIFICATION: " g-token ",
        BING_SITE_VERIFICATION: "b-token",
      }),
    ).toEqual({ google: "g-token", other: { "msvalidate.01": "b-token" } });
  });
});
