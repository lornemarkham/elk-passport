/**
 * **What a person wrote about a market, with where it came from.**
 *
 * The same rule as `towns/editorial.ts`: a market page is offered to search
 * engines only with a lead a person wrote and checked, so a name swapped into
 * a template never qualifies. Every fact below was read at the URL beside it
 * on the date given (Wikipedia's REST summary, 2026-12-21). The lead says what
 * the place is and, in the same breath, what Atlas does and does not hold
 * there, because a page that praised a city it could not send anyone around
 * would be the pretence the launch brief forbids.
 */
export interface MarketSource {
  readonly title: string;
  readonly url: string;
  /** `YYYY-MM-DD`, the day the fact was read there. */
  readonly read: string;
}

export interface MarketEditorial {
  readonly lead: string;
  readonly sources: readonly MarketSource[];
}

export const MARKET_EDITORIAL: Readonly<Record<string, MarketEditorial>> = {
  denver: {
    lead:
      "Denver is the capital of Colorado and its biggest city, about 715,000 " +
      "people at the 2020 census, in the South Platte River valley just east of " +
      "the Front Range of the Rocky Mountains. Right now Go Have a Day knows " +
      "what is on: dated events at Denver's venues, read from the city's " +
      "own listings. It does not yet know Denver's restaurants, trails or " +
      "places, and this page says so rather than guess.",
    sources: [
      {
        title: "Denver — Wikipedia (2020 census; Front Range; state capital)",
        url: "https://en.wikipedia.org/wiki/Denver",
        read: "2026-12-21",
      },
    ],
  },
  utah: {
    lead:
      "Park City sits in Summit County, Utah, about 32 miles (51 km) from " +
      "downtown Salt Lake City, a town of roughly 8,400 people whose visitors " +
      "far outnumber them. Salt Lake City is Utah's capital, about 200,000 " +
      "people in the city and 1.3 million in its metro area. Today Go Have a " +
      "Day holds what is on in Park City, read from its listings; Salt Lake " +
      "City, and every restaurant, trail and ski area in Utah, are not in " +
      "Atlas yet, and this page says so.",
    sources: [
      {
        title:
          "Park City, Utah — Wikipedia (2020 census; Summit County; distance)",
        url: "https://en.wikipedia.org/wiki/Park_City,_Utah",
        read: "2026-12-21",
      },
      {
        title: "Salt Lake City — Wikipedia (2020 census; metro area; capital)",
        url: "https://en.wikipedia.org/wiki/Salt_Lake_City",
        read: "2026-12-21",
      },
    ],
  },
};
