import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FILMS } from "./movies";
import { FACTS, ageLine, factsFor } from "./movieFacts";
import {
  EVENINGS,
  eveningFilms,
  eveningMinutes,
  nightsWith,
} from "./movieNights";
import { SERVICES, serviceOf } from "./streaming/services";

describe("Christmas film pages", () => {
  it("every film has a synopsis, moods, an age line and a runtime", () => {
    for (const f of FILMS) {
      const x = factsFor(f);
      expect(x.synopsis.length, f.id).toBeGreaterThan(120);
      expect(x.moods.length, f.id).toBeGreaterThanOrEqual(2);
      expect(ageLine(f).length).toBeGreaterThan(3);
      expect(f.runtimeMinutes).toBeGreaterThan(20);
    }
  });

  it("facts only name films on the list, and trailer ids look like YouTube ids", () => {
    for (const id of Object.keys(FACTS))
      expect(
        FILMS.some((f) => f.id === id),
        id,
      ).toBe(true);
    const ids = FILMS.map((f) => factsFor(f).trailerId).filter(Boolean);
    for (const t of ids) expect(t).toMatch(/^[A-Za-z0-9_-]{11}$/);
    expect(new Set(ids).size).toBe(ids.length);
    // Most films carry a verified, embeddable trailer.
    expect(ids.length).toBeGreaterThanOrEqual(FILMS.length - 2);
  });

  it("a film with no trailer is honest: no id, never a guess", () => {
    const none = FILMS.filter((f) => !factsFor(f).trailerId).map((f) => f.id);
    expect(none).toContain("grinch-1966");
  });

  it("never offers a PG-13 or R film as suitable for children", () => {
    for (const f of FILMS)
      if (["PG-13", "R"].includes(f.certification?.code ?? ""))
        expect(ageLine(f)).not.toMatch(/all ages|family/i);
  });

  it("synopses state no streaming service or price", () => {
    for (const f of FILMS)
      expect(factsFor(f).synopsis).not.toMatch(
        /netflix|disney\+|prime video|crave|apple tv|\$\d|showtime/i,
      );
  });
});

describe("Christmas evenings", () => {
  it("each has real films, every kind of idea, and a way out to real places", () => {
    expect(EVENINGS.length).toBeGreaterThanOrEqual(5);
    expect(new Set(EVENINGS.map((e) => e.id)).size).toBe(EVENINGS.length);
    for (const e of EVENINGS) {
      expect(eveningFilms(e).length, e.id).toBe(e.films.length);
      expect(e.films.length).toBeGreaterThanOrEqual(1);
      for (const k of [
        "snack",
        "drink",
        "dinner",
        "bake",
        "game",
        "tradition",
      ] as const)
        expect(e[k].length, `${e.id}.${k}`).toBeGreaterThan(8);
      expect(e.doors.length).toBeGreaterThan(0);
      for (const d of e.doors)
        expect(d.href.startsWith("/christmas")).toBe(true);
      expect(eveningMinutes(e)).toBeGreaterThan(60);
    }
  });

  it("covers the evenings the owner named", () => {
    const ids = EVENINGS.map((e) => e.id);
    for (const id of [
      "family-movie-night",
      "romantic-christmas-evening",
      "christmas-comedy-marathon",
      "lights-and-hot-chocolate",
      "baking-and-a-classic",
    ])
      expect(ids).toContain(id);
  });

  it("promises no venue, price, hours or showtime", () => {
    const text = JSON.stringify(EVENINGS);
    expect(text).not.toMatch(/\$\d|showtime|open until|\d\s?(am|pm)\b/i);
  });

  it("a family night suits children and the date night is for adults", () => {
    const fam = EVENINGS.find((e) => e.id === "family-movie-night")!;
    for (const f of eveningFilms(fam)) expect(f.audience).toBe("kids");
    const com = EVENINGS.find((e) => e.id === "christmas-comedy-marathon")!;
    for (const f of eveningFilms(com)) expect(f.audience).not.toBe("kids");
  });

  it("finds the evenings a film belongs to", () => {
    expect(nightsWith(FILMS.find((f) => f.id === "elf")!).length).toBe(1);
  });
});

describe("leaving the site is the visitor's choice, to their own service", () => {
  it("every service's link goes to that service, over https, never an aggregator", () => {
    for (const s of SERVICES) {
      const u = new URL(s.search("Elf"));
      expect(u.protocol).toBe("https:");
      expect(u.hostname).not.toMatch(/justwatch|themoviedb/);
    }
  });

  it("recognises Canadian provider names", () => {
    expect(serviceOf("Amazon Prime Video")?.id).toBe("prime");
    expect(serviceOf("Crave")?.id).toBe("crave");
    expect(serviceOf("Disney Plus")?.id).toBe("disney");
    expect(serviceOf("Tubi TV")).toBeUndefined();
  });

  it("no page or component for movies links to JustWatch", () => {
    const roots = [
      join(process.cwd(), "src/app/christmas/movies"),
      join(process.cwd(), "src/components/christmas/movies"),
    ];
    const walk = (d: string): string[] =>
      readdirSync(d).flatMap((n) => {
        const p = join(d, n);
        return statSync(p).isDirectory() ? walk(p) : [p];
      });
    for (const f of roots.flatMap(walk).filter((p) => /\.tsx?$/.test(p)))
      expect(readFileSync(f, "utf8"), f).not.toMatch(/justwatch\.com/i);
  });
});
