import { describe, expect, it } from "vitest";
import { secureUrl } from "./secureUrl";

describe("secureUrl", () => {
  it("asks for the https address of an http picture, changing nothing else", () => {
    expect(
      secureUrl(
        "http://res.cloudinary.com/simpleview/image/upload/v1494261016/clients/kelowna/a.jpg",
      ),
    ).toBe(
      "https://res.cloudinary.com/simpleview/image/upload/v1494261016/clients/kelowna/a.jpg",
    );
    expect(secureUrl("HTTP://Example.com/x.png?a=1&b=2")).toBe(
      "https://Example.com/x.png?a=1&b=2",
    );
  });

  it("leaves everything that is not an http address alone", () => {
    for (const u of [
      "https://x.test/a.jpg",
      "/images/local.png",
      "data:image/png;base64,AAAA",
      "not a url",
      "",
      "httpx://odd.test/a",
    ])
      expect(secureUrl(u)).toBe(u);
  });
});
