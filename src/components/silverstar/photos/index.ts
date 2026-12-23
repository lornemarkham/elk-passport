import type { StaticImageData } from "next/image";
import alpenglow from "./alpenglow.jpg";
import village from "./village.jpg";
import mainStreet from "./main-street.jpg";
import chalet from "./chalet.jpg";
import bigWhiteGhosts from "./big-white-ghosts.jpg";
import bigWhiteGemLake from "./big-white-gem-lake.jpg";
import winterParkVillage from "./winter-park-village.jpg";
import winterParkBase from "./winter-park-base.jpg";
import winterParkExpress from "./winter-park-express.jpg";

/**
 * **Photographs of each mountain itself** (SilverStar M1891; Big White M1965), the same rule as Christmas's
 * six ways (M1128): openly licensed on Wikimedia Commons, credited as the
 * licence asks, printed beside the picture. They set the mood of the mountain
 * page and its doors; they are **never** a find's picture. An event, a place or
 * a restaurant keeps Atlas's own picture or the plain frame (§12, 2026-11-13).
 *
 * They are old photographs (2007–2014) of the mountain and the village, so
 * nothing on the page lets one stand for today's snow or today's village.
 */
export interface MountainPhoto {
  readonly image: StaticImageData;
  readonly alt: string;
  /** `object-position`, where the subject sits. */
  readonly focus: string;
  readonly page: string;
  readonly author: string;
  readonly license: string;
  readonly licenseUrl: string;
  readonly taken: string;
}

const BY_SA_3 = {
  license: "CC BY-SA 3.0",
  licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
};

export const PHOTOS = {
  alpenglow: {
    image: alpenglow,
    alt: "Silver Star Mountain's snowy summit lit gold by the last sun under an orange evening sky",
    focus: "60% 70%",
    page: "https://commons.wikimedia.org/wiki/File:Silver_Star_Moountain_-_panoramio.jpg",
    author: "Jack Borno",
    taken: "December 2013",
    ...BY_SA_3,
  },
  village: {
    image: village,
    alt: "Brightly painted SilverStar village lodges under deep snow among tall frosted spruce",
    focus: "50% 65%",
    page: "https://commons.wikimedia.org/wiki/File:Silver_Star_Mountain_-_panoramio.jpg",
    author: "Jack Borno",
    taken: "February 2011",
    ...BY_SA_3,
  },
  mainStreet: {
    image: mainStreet,
    alt: "SilverStar's Main Street: tall orange, blue and green Victorian-style buildings and banners above a snowy street",
    focus: "40% 55%",
    page: "https://commons.wikimedia.org/wiki/File:Silver_star_village_(420837006).jpg",
    author: "Jodie Wilson",
    taken: "March 2007",
    license: "CC BY 2.0",
    licenseUrl: "https://creativecommons.org/licenses/by/2.0",
  },
  chalet: {
    image: chalet,
    alt: "A small yellow chalet buried to its windows in snow, its roof capped with a deep pillow of fresh snow",
    focus: "45% 50%",
    page: "https://commons.wikimedia.org/wiki/File:Hooter_Hotel_-_panoramio.jpg",
    author: "Jack Borno",
    taken: "March 2014",
    ...BY_SA_3,
  },
  bigWhiteGhosts: {
    image: bigWhiteGhosts,
    alt: "A skier carving down a groomed Big White run past snow-plastered 'snow ghost' trees under a deep blue sky",
    focus: "70% 60%",
    page: "https://commons.wikimedia.org/wiki/File:1Mikeblackdimond.jpg",
    author: "Mikeh0303",
    taken: "2006",
    license: "CC BY 2.5",
    licenseUrl: "https://creativecommons.org/licenses/by/2.5",
  },
  bigWhiteGemLake: {
    image: bigWhiteGemLake,
    alt: "Big White's Gem Lake Express chairlift rising past rime-covered trees above a sea of cloud",
    focus: "40% 60%",
    page: "https://commons.wikimedia.org/wiki/File:Gem_Lake_Express.jpg",
    author: "Hamedog",
    taken: "January 2006",
    ...BY_SA_3,
  },
  winterParkVillage: {
    image: winterParkVillage,
    alt: "Winter Park's village under a deep blue Colorado sky: the Village Cabriolet station, painted lodges and a snowy forested ridge behind",
    focus: "50% 55%",
    page: "https://commons.wikimedia.org/wiki/File:Winter_Park_Ski_Resort_-_Colorado_(13843211033).jpg",
    author: "Murray Foubister",
    taken: "March 2014",
    license: "CC BY-SA 2.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/2.0",
  },
  winterParkBase: {
    image: winterParkBase,
    alt: "Snow-dusted spruce in Winter Park's village square, lodges behind and a ski run climbing the hill beyond",
    focus: "55% 55%",
    page: "https://commons.wikimedia.org/wiki/File:Winter_Park_Ski_Resort,_Colorado_-_panoramio.jpg",
    author: "Robert Meszaros",
    taken: "April 2010",
    license: "CC BY 3.0",
    licenseUrl: "https://creativecommons.org/licenses/by/3.0",
  },
  winterParkExpress: {
    image: winterParkExpress,
    alt: "An Amtrak locomotive leading the ski train down a snowy line past Front Range rock faces",
    focus: "60% 55%",
    page: "https://commons.wikimedia.org/wiki/File:Winter_Park_Express_at_Plainview.jpg",
    author: "Rocketdawg25",
    taken: "March 2022",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
  },
} as const satisfies Record<string, MountainPhoto>;

export type PhotoId = keyof typeof PHOTOS;
