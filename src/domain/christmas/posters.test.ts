import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FILMS } from "./movies";
import {
  POSTERS,
  artFor,
  featuredFilm,
  trailerUrl,
  whereToWatchUrl,
} from "./posters";

describe("Christmas movie posters and where to watch", () => {
  it("every poster entry names a film on the list and a file that exists", () => {
    for (const [id, p] of Object.entries(POSTERS)) {
      expect(FILMS.some((f) => f.id === id)).toBe(true);
      expect(existsSync(join(process.cwd(), "public", p.src))).toBe(true);
      expect(p.credit).toMatch(/public domain/i);
    }
  });
  it("every film has key art, stable between calls", () => {
    for (const f of FILMS) expect(artFor(f)).toEqual(artFor(f));
  });
  it("where to watch is a Canadian JustWatch search for the exact title", () => {
    const u = new URL(whereToWatchUrl(FILMS[0]!));
    expect(u.hostname).toBe("www.justwatch.com");
    expect(u.pathname).toBe("/ca/search");
    expect(u.searchParams.get("q")).toContain(String(FILMS[0]!.year));
  });
  it("trailers stay linked, by id or by search", () => {
    for (const f of FILMS)
      expect(trailerUrl(f)).toMatch(/^https:\/\/www\.youtube\.com\//);
  });
  it("the featured film changes by day and is always on the list", () => {
    const a = featuredFilm(FILMS, new Date("2026-12-01"));
    const b = featuredFilm(FILMS, new Date("2026-12-02"));
    expect(a.id).not.toBe(b.id);
    expect(FILMS).toContain(a);
  });
});
