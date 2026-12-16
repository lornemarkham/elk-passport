import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
import {
  OFF_BEATEN_PATH,
  mediaApproved,
  publishedMedia,
  publishedRecommendation,
  upcomingCourses,
  offBeatenBySlug,
  offBeatenIn,
  type FeaturedExperience,
} from "./index";

const avaware = offBeatenBySlug("avaware")!;
const withItems = (items: FeaturedExperience["manifest"]["items"]) => ({
  ...avaware,
  manifest: { items },
});
const photo = (over = {}) => ({
  id: "p1",
  kind: "photo" as const,
  file: "a.jpg",
  thumb: "a-t.jpg",
  alt: "x",
  approved: false,
  ...over,
});

describe("featured Off the Beaten Path", () => {
  it("finds Avaware and mounts it in Snow, SilverStar and Discover", () => {
    expect(avaware.name).toBe("Avaware");
    expect(avaware.person.name).toBe("Bradley Atkins");
    for (const e of ["snow", "silverstar", "go-have-a-day"] as const)
      expect(offBeatenIn(e).map((f) => f.slug)).toContain("avaware");
  });

  it("every fact is sourced and read on a real day", () => {
    for (const f of OFF_BEATEN_PATH) {
      for (const s of [
        f.person.bio,
        f.contact.email,
        f.contact.phone,
        f.courses,
        f.steps,
        ...f.offers.map((o) => o.price),
      ]) {
        expect(s.source).toMatch(/^https:\/\//);
        expect(s.checked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      }
    }
  });

  it("publishes no personal footage until someone approved it", () => {
    // Avaware's own website photographs are approved and named; nothing
    // personal (videos, a recommendation in Lorne's words) is published.
    const shipped = publishedMedia(avaware);
    expect(shipped.videos).toEqual([]);
    expect(shipped.photos.length).toBeGreaterThan(0);
    expect(shipped.photos.every((p) => mediaApproved(p))).toBe(true);
    expect(shipped.photos.filter((p) => p.role === "person")).toHaveLength(1);
    expect(shipped.photos.filter((p) => p.role === "hero")).toHaveLength(1);
    expect(publishedRecommendation(avaware)).toBeUndefined();
    expect(mediaApproved(photo())).toBe(false);
    expect(mediaApproved(photo({ approved: true }))).toBe(false);
    expect(
      mediaApproved(photo({ approved: true, approvedBy: "L", approvedOn: "" })),
    ).toBe(false);
    const ok = photo({
      approved: true,
      approvedBy: "L",
      approvedOn: "2026-12-16",
    });
    expect(publishedMedia(withItems([photo(), ok])).photos).toEqual([ok]);
  });

  it("an approved recommendation needs words and an approval", () => {
    const rec = { text: "Go.", by: "L", approved: true };
    expect(
      publishedRecommendation({
        ...avaware,
        manifest: { items: [], recommendation: rec },
      }),
    ).toBeUndefined();
    expect(
      publishedRecommendation({
        ...avaware,
        manifest: {
          items: [],
          recommendation: { ...rec, approvedBy: "L", approvedOn: "2026-12-16" },
        },
      }),
    ).toBeDefined();
  });

  it("every approved item in the shipped manifest has its files", () => {
    for (const f of OFF_BEATEN_PATH)
      for (const m of f.manifest.items.filter(mediaApproved))
        for (const file of [m.file, m.thumb, m.large].filter(Boolean))
          expect(
            existsSync(
              join(process.cwd(), "public/off-the-beaten-path", f.slug, file!),
            ),
          ).toBe(true);
  });

  it("lists only courses that have not started, soonest first", () => {
    const u = upcomingCourses(avaware, "2026-12-15");
    expect(u[0]!.start).toBe("2026-12-19");
    expect(u.every((x) => x.start >= "2026-12-15")).toBe(true);
    expect(upcomingCourses(avaware, "2027-03-14")).toEqual([]);
  });
});
