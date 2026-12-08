/**
 * **What a person wrote about a town, with where it came from.**
 *
 * A town page is only offered to search engines when it says something a
 * list of places cannot (`townIsIndexable`). This is that something: a short
 * lead in Go Have a Day's own words, every fact in it checked against the
 * source named beside it on the date given. No lead here means the page
 * still works for a visitor but asks not to be indexed.
 *
 * Adding a town is writing an entry, never generating one: a lead produced
 * by swapping the town's name into a sentence is exactly the thin page the
 * gate exists to keep out.
 */
export interface TownSource {
  readonly title: string;
  readonly url: string;
  /** `YYYY-MM-DD`, the day the fact was read there. */
  readonly read: string;
}

export interface TownEditorial {
  /** Two or three sentences. Every fact in it is in `sources`. */
  readonly lead: string;
  readonly sources: readonly TownSource[];
}

export const TOWN_EDITORIAL: Readonly<Record<string, TownEditorial>> = {
  vernon: {
    lead:
      "Vernon is the largest city in the North Okanagan, about 44,500 people " +
      "between Okanagan Lake and Swan Lake, with Coldstream, Lumby, Armstrong " +
      "and the SilverStar road all a short drive away. What follows is what " +
      "Atlas knows well enough to say something real about: the parks, " +
      "farms, galleries, tables and businesses in town, each with its own page.",
    sources: [
      {
        title:
          "Vernon, British Columbia — Wikipedia (2021 census; lakes; regional district)",
        url: "https://en.wikipedia.org/wiki/Vernon,_British_Columbia",
        read: "2026-12-07",
      },
    ],
  },
};
