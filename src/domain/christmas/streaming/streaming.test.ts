import { describe, expect, it } from "vitest";
import { FILMS } from "../movies";
import {
  freshness,
  headline,
  streamsTonight,
  usable,
  type Availability,
} from "./model";
import { fetchAvailability, matchFilm, parseProviders } from "./tmdb";

const NOW = new Date("2026-11-24T18:00:00Z");

// The documented shape of GET /movie/{id}/watch/providers.
const BODY = {
  id: 771,
  results: {
    US: {
      link: "https://www.themoviedb.org/movie/771/watch?locale=US",
      flatrate: [
        {
          provider_id: 337,
          provider_name: "Disney Plus",
          logo_path: "/us.jpg",
        },
      ],
    },
    CA: {
      link: "https://www.themoviedb.org/movie/771-home-alone/watch?locale=CA",
      flatrate: [
        { provider_id: 230, provider_name: "Crave", logo_path: "/crave1.jpg" },
        { provider_id: 8, provider_name: "Netflix", logo_path: "/nflx1.jpg" },
      ],
      ads: [
        { provider_id: 73, provider_name: "Tubi TV", logo_path: "/tubi1.jpg" },
      ],
      rent: [
        { provider_id: 2, provider_name: "Apple TV", logo_path: "/atv01.jpg" },
        {
          provider_id: 3,
          provider_name: "Evil",
          logo_path: "https://evil/x.js",
        },
      ],
      buy: [
        { provider_id: 2, provider_name: "Apple TV", logo_path: "/atv01.jpg" },
      ],
    },
  },
};

describe("parseProviders", () => {
  const a = parseProviders("home-alone", BODY, NOW.toISOString());

  it("reads Canada only — never another region", () => {
    expect(a.offers.map((o) => o.provider)).not.toContain("Disney Plus");
    expect(a.link).toContain("locale=CA");
  });

  it("keeps the five kinds apart", () => {
    const by = (k: string) =>
      a.offers.filter((o) => o.kind === k).map((o) => o.provider);
    expect(by("subscription")).toEqual(["Netflix", "Crave"]);
    expect(by("free-ads")).toEqual(["Tubi TV"]);
    expect(by("rent")).toContain("Apple TV");
    expect(by("buy")).toEqual(["Apple TV"]);
    expect(by("free")).toEqual([]);
  });

  it("drops a logo that is not a TMDB path", () => {
    const evil = a.offers.find((o) => o.provider === "Evil");
    expect(evil?.logoPath).toBeUndefined();
  });

  it("is `none` when Canada has no listing, even if the US does", () => {
    const only = { results: { US: BODY.results.US } };
    expect(parseProviders("x", only, NOW.toISOString()).status).toBe("none");
    expect(parseProviders("x", null, NOW.toISOString()).status).toBe("none");
  });

  it("ignores a link that is not TMDB's", () => {
    const bad = {
      results: {
        CA: {
          link: "http://phish.example",
          flatrate: [{ provider_id: 1, provider_name: "A" }],
        },
      },
    };
    expect(parseProviders("x", bad, NOW.toISOString()).link).toBeUndefined();
  });
});

describe("matchFilm", () => {
  const elf = FILMS.find((f) => f.id === "elf")!;
  it("needs the same title and a year within one", () => {
    expect(
      matchFilm(elf, [{ id: 1, title: "Elf", release_date: "2003-11-07" }]),
    ).toBe(1);
    expect(
      matchFilm(elf, [{ id: 2, title: "Elf", release_date: "2019-01-01" }]),
    ).toBeUndefined();
    expect(
      matchFilm(elf, [
        { id: 3, title: "Elfen Lied", release_date: "2003-01-01" },
      ]),
    ).toBeUndefined();
    expect(matchFilm(elf, undefined)).toBeUndefined();
  });
});

describe("fetchAvailability", () => {
  const elf = FILMS.find((f) => f.id === "elf")!;
  const ok = (b: unknown) => new Response(JSON.stringify(b), { status: 200 });

  it("searches, matches, then reads Canadian providers", async () => {
    const urls: string[] = [];
    const r = await fetchAvailability(elf, "k".repeat(32), NOW, async (u) => {
      urls.push(u);
      return u.includes("/search/")
        ? ok({
            results: [{ id: 10719, title: "Elf", release_date: "2003-10-09" }],
          })
        : ok(BODY);
    });
    expect(r.tmdbId).toBe(10719);
    expect(r.availability.status).toBe("offers");
    expect(r.availability.checkedAt).toBe(NOW.toISOString());
    expect(urls[1]).toContain("/movie/10719/watch/providers");
  });

  it("is unknown — not a guess — when nothing matches", async () => {
    const r = await fetchAvailability(elf, "k".repeat(32), NOW, async () =>
      ok({
        results: [
          { id: 5, title: "Something Else", release_date: "2003-01-01" },
        ],
      }),
    );
    expect(r.availability.status).toBe("unknown");
  });

  it("throws on an HTTP error so the caller keeps its last good answer", async () => {
    await expect(
      fetchAvailability(
        elf,
        "k".repeat(32),
        NOW,
        async () => new Response("no", { status: 429 }),
      ),
    ).rejects.toThrow();
  });

  it("sends a long token as a bearer header, never in the URL", async () => {
    let seen: { url: string; init?: RequestInit } | undefined;
    await fetchAvailability(elf, "e".repeat(80), NOW, async (url, init) => {
      seen ??= { url, init };
      return ok({ results: [] });
    });
    expect(seen?.url).not.toContain("eeee");
    expect(
      (seen?.init?.headers as Record<string, string>).Authorization,
    ).toMatch(/^Bearer /);
  });
});

describe("freshness and wording", () => {
  const at = (days: number): Availability => ({
    filmId: "x",
    status: "offers",
    checkedAt: new Date(NOW.getTime() - days * 86_400_000).toISOString(),
    offers: [{ kind: "subscription", providerId: 1, provider: "Crave" }],
  });

  it("ages fresh → stale → expired", () => {
    expect(freshness(at(0), NOW)).toBe("fresh");
    expect(freshness(at(5), NOW)).toBe("stale");
    expect(freshness(at(20), NOW)).toBe("expired");
    expect(freshness(undefined, NOW)).toBe("never");
  });

  it("an expired listing stops being a claim but remembers when it was checked", () => {
    const u = usable(at(20), "x", NOW);
    expect(u.status).toBe("unknown");
    expect(u.offers).toEqual([]);
    expect(u.checkedAt).toBe(at(20).checkedAt);
  });

  it("never says a rental is included, or unknown is none", () => {
    const rent: Availability = {
      filmId: "x",
      status: "offers",
      checkedAt: NOW.toISOString(),
      offers: [{ kind: "rent", providerId: 2, provider: "Apple TV" }],
    };
    expect(headline(rent)).toBe("Rent only");
    expect(streamsTonight(rent)).toBe(false);
    expect(headline({ filmId: "x", status: "unknown", offers: [] })).toMatch(
      /not confirmed/,
    );
    expect(
      headline({
        filmId: "x",
        status: "none",
        checkedAt: NOW.toISOString(),
        offers: [],
      }),
    ).toMatch(/No Canadian/);
    expect(headline(at(0))).toBe("Included with Crave");
    expect(streamsTonight(at(0))).toBe(true);
  });
});
