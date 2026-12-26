import type { StopType } from "@/domain/silverstar/stops";

/**
 * **A mountain destination: one configuration, one shared template** (M1965,
 * Operation First Chair).
 *
 * Every mountain front page is the same composition
 * (`src/components/mountain/MountainHome.tsx`): welcome, the mountain today,
 * what's happening, things to do, eat & drink, off the beaten path, make it a
 * day, bring your crew, Sesh Wars. What differs is only what is written
 * here — the mountain's name, its photographs, its colour, the circle Atlas
 * is read inside, and which of Passport's shared capabilities exist for it
 * yet. Nothing here is a fact about today: snow, lifts, events and venues are
 * Atlas's, read live (doctrine §17).
 *
 * Go Have a Day is not the resort. A destination page says so, and nothing
 * here may name a resort as a partner (owner brief, M1965 §3).
 */
export interface MountainDestination {
  /** The Snow Day mountain id (`src/domain/snow/mountains.ts`). */
  readonly id: string;
  readonly name: string;
  /** "above Vernon, BC": where it is, in a visitor's words. */
  readonly where: string;
  /** This page. */
  readonly path: string;
  /** The village centre Atlas's records are measured from. */
  readonly centre: { readonly latitude: number; readonly longitude: number };
  /** Inside this is "on the mountain" (Atlas's own coordinates, straight line). */
  readonly withinKm: number;
  /** Openly licensed photographs of this mountain (mood only, never a find). */
  readonly hero: MountainPhotoId;
  readonly second?: MountainPhotoId;
  /**
   * A photograph of the mountain across the top of a category's panel, by
   * view id (M1976). Mood only, credited and dated like the hero; a panel
   * with none is plain. Stay has none on purpose: its decision leads.
   */
  readonly panelPhotos?: Readonly<Record<string, MountainPhotoId>>;
  /** The mountain's own accent, on a warm-white page. */
  readonly accent: string;
  /** The accent, bright enough to read on the hero photograph. */
  readonly glow: string;
  /** Text on the accent. */
  readonly onAccent: string;
  /** One line under the headline. */
  readonly line: string;
  /**
   * The IANA zone the resort keeps time in. Absent means the Okanagan's
   * `America/Vancouver`, which is what every Canadian mountain here uses.
   */
  readonly timeZone?: string;
  /** How a visitor reads snow depth: Canadian mountains in cm, American in inches. */
  readonly units?: "metric" | "imperial";
  /** Who this mountain is, in a breath (the hero's strapline). */
  readonly tagline?: string;
  /** Starter sentences under the ask box: what people most want to know. */
  readonly asks?: readonly string[];
  /**
   * The village guide (filters, a timed day built by hand), where it is built.
   * Without one, "+ My day" is not offered and Plan a Day starts a Snow Day.
   */
  readonly guide?: string;
  /** Discovery's named-place id (`onSite.ts`), when Discovery holds the page to it. */
  readonly discoveryAt?: string;
  /** Christmas's own place id for `/christmas?at=`. */
  readonly christmasAt?: string;
  /** Activities this mountain offers, in the order the page lists them. */
  readonly activities: readonly ActivityId[];
  /** Pubs and venues Passport features editorially (`locals.ts`), by mountain id. */
  readonly favourites: boolean;
  /** What the mountain is like, in a few plain words (identity, not data). */
  readonly character?: readonly string[];
  /** Official links a visitor needs to decide and book. Never prices, never availability. */
  readonly practical?: Practical;
  /** Where a mountain day continues past the boundary (a town, a valley). */
  readonly beyond?: Beyond;
  /** The resort's own named places to ski, ride and play, for "find your terrain". */
  readonly highlights?: readonly Highlight[];
  /** A way to arrive that is not a car, when the resort publishes one. */
  readonly transit?: Transit;
}

export type Vibe = "learn" | "cruise" | "steep" | "park" | "night" | "family";

/**
 * **One place or experience, in the resort's own words** (Winter Park,
 * 2026-12-22). `quote` is verbatim and `source` is the page it was read on, so
 * the card can say who is talking. Identity, never a condition: nothing here
 * says what is open today, how much snow there is, or what anything costs.
 */
export interface Highlight {
  readonly id: string;
  readonly emoji: string;
  readonly title: string;
  readonly vibes: readonly Vibe[];
  readonly quote: string;
  readonly source: string;
  /** A date the resort published, shown beside the card ("opens Dec 19"). */
  readonly note?: string;
}

/**
 * **Arriving without a car** (Winter Park Express). Every fact is the resort's
 * published line with its page; tickets and today's running are the
 * operators' to say, and the links go to them.
 */
export interface Transit {
  readonly title: string;
  readonly photo: MountainPhotoId;
  readonly facts: readonly { readonly text: string; readonly source: string }[];
  readonly links: readonly PracticalLink[];
}

export interface PracticalLink {
  readonly label: string;
  readonly url: string;
  /** Who runs the page: said beside the link, so it is never mistaken for ours. */
  readonly by: string;
}

/**
 * **The practical door-openers** (M1970): where to book a bed, what a pass
 * covers, whether the road is open, and the one thing Atlas holds nothing for.
 * Each is somebody else's page, linked and named. Passport states no price and
 * no availability: those are the operator's.
 */
export interface Practical {
  /** Where a visitor books a bed (the resort's own lodging pages). */
  readonly stay: readonly PracticalLink[];
  /** Passes and tickets: what to confirm before the day. */
  readonly passes: readonly PracticalLink[];
  /** Road conditions on the way up. */
  readonly road: PracticalLink;
  /** Bed-specific booking pages for a venue Atlas names (by Atlas's title). */
  readonly book?: Readonly<Record<string, PracticalLink>>;
  /** Cutting a Christmas tree: the official permit page and what it says. */
  readonly tree?: PracticalLink;
}

export interface Beyond {
  /** The town the mountain looks down on, as a visitor says it. */
  readonly town: string;
  /** Passport's town page (`/places/in/<slug>`), when one exists. */
  readonly townPath?: string;
  /** Sentences that open Discovery *not* held to the mountain. */
  readonly asks: readonly { readonly label: string; readonly ask: string }[];
}

/** Photo ids in `src/components/silverstar/photos` (the mountain photo registry). */
export type MountainPhotoId =
  | "alpenglow"
  | "village"
  | "mainStreet"
  | "chalet"
  | "bigWhiteGhosts"
  | "bigWhiteGemLake"
  | "winterParkVillage"
  | "winterParkBase"
  | "winterParkExpress";

/**
 * **What a visitor can do on a mountain, named the way they'd say it.** Each
 * is evidenced by Atlas: a group shows only when Atlas holds a record on the
 * mountain whose kind or words say so (`thingsToDo` in `home.ts`). A
 * destination lists the ones the mountain is known to offer; the page still
 * drops any Atlas holds nothing for, and never claims one Atlas does not.
 */
export type ActivityId =
  | "ski"
  | "nordic"
  | "tubing"
  | "skating"
  | "pond-hockey"
  | "lessons"
  | "programs"
  | "non-skier";

export interface Activity {
  readonly id: ActivityId;
  readonly label: string;
  readonly emoji: string;
  /** Passport's groups (`StopType`) whose records belong here. */
  readonly types: readonly StopType[];
  /** Words in Atlas's title, subtype or description that also place a record here. */
  readonly words?: RegExp;
  /** Words that keep a record out (a ski *lesson* is not "Skiing & riding"). */
  readonly not?: RegExp;
}

const LESSON = /\b(lessons?|ski school|snow school|coaching|clinic|instruct)/i;
const PROGRAM =
  /\b(camps?|programs?|programmes?|club|race|racing|league|avalanche|ast\b|backcountry|guid(e|ed|ing)|tour)\b/i;

export const ACTIVITIES: Record<ActivityId, Activity> = {
  ski: {
    id: "ski",
    label: "Skiing & snowboarding",
    emoji: "🎿",
    types: ["skiing", "mountain"],
    not: LESSON,
  },
  nordic: {
    id: "nordic",
    label: "Nordic & snowshoeing",
    emoji: "🥾",
    types: ["snowshoe"],
    words: /\b(nordic|cross[- ]country|snowshoe|fat ?bike)/i,
  },
  tubing: {
    id: "tubing",
    label: "Tubing",
    emoji: "🛷",
    types: ["tubing"],
    words: /\btub(e|ing)\b/i,
  },
  skating: {
    id: "skating",
    label: "Skating",
    emoji: "⛸️",
    types: ["skating"],
    words: /\bskat(e|ing)\b/i,
    not: /\bhockey\b/i,
  },
  "pond-hockey": {
    id: "pond-hockey",
    label: "Pond hockey",
    emoji: "🏒",
    types: [],
    words: /\bpond hockey|shinny\b/i,
  },
  lessons: {
    id: "lessons",
    label: "Lessons",
    emoji: "🧑‍🏫",
    types: [],
    words: LESSON,
  },
  programs: {
    id: "programs",
    label: "Specialty programs",
    emoji: "🏔️",
    types: [],
    words: PROGRAM,
    not: /\bdinner|snowcat dinner\b/i,
  },
  "non-skier": {
    id: "non-skier",
    label: "Not skiing today",
    emoji: "☕",
    types: ["spa", "art", "shop", "music"],
  },
};

export const DESTINATIONS: readonly MountainDestination[] = [
  {
    id: "silverstar",
    name: "SilverStar",
    where: "above Vernon, BC",
    path: "/snow/silverstar",
    centre: { latitude: 50.359, longitude: -119.061 },
    withinKm: 3.5,
    hero: "alpenglow",
    second: "village",
    panelPhotos: {
      coffee: "mainStreet",
      lunch: "village",
      apres: "chalet",
    },
    accent: "#e2572b",
    glow: "#ff8a4d",
    onAccent: "#ffffff",
    line: "A painted village on top of the Monashees. Go shred. Bring your crew. Go have a day.",
    tagline: "The painted village above Vernon",
    asks: [
      "Stay Friday night or drive up Saturday?",
      "Coffee before first chair",
      "Which lifts and runs are open?",
      "A late lunch",
      "Meet friends at Long John's",
      "A Christmas tree outing",
    ],
    guide: "/snow/silverstar/explore",
    character: [
      "A painted, ski-in ski-out village",
      "An Ikon Pass mountain",
      "Sovereign Lake Nordic next door",
    ],
    practical: {
      stay: [
        {
          label: "Places to stay in the village",
          url: "https://www.skisilverstar.com/lodging-amenities/places-to-stay/",
          by: "SilverStar Mountain Resort",
        },
        {
          label: "Winter accommodation deals",
          url: "https://www.skisilverstar.com/lodging-amenities/offers-packages/winter-accommodation-deals/",
          by: "SilverStar Mountain Resort",
        },
      ],
      passes: [
        {
          label: "Ikon Pass at SilverStar",
          url: "https://www.ikonpass.com/en/destinations/silverstar-mountain",
          by: "Ikon Pass",
        },
        {
          label: "Ikon Pass: what SilverStar says",
          url: "https://www.skisilverstar.com/tickets-passes/ikon-pass/",
          by: "SilverStar Mountain Resort",
        },
        {
          label: "Star Card guide",
          url: "https://www.skisilverstar.com/tickets-passes/star-card-guide/",
          by: "SilverStar Mountain Resort",
        },
        {
          label: "Winter lift tickets",
          url: "https://www.skisilverstar.com/tickets-passes/winter-tickets/",
          by: "SilverStar Mountain Resort",
        },
      ],
      road: {
        label: "Road conditions on DriveBC",
        url: "https://drivebc.ca",
        by: "DriveBC (Province of BC)",
      },
      book: {
        "the bulldog hotel": {
          label: "Book at The Bulldog Hotel",
          url: "https://thebulldog.com/",
          by: "The Bulldog Hotel",
        },
      },
      tree: {
        label: "Christmas tree permits",
        url: "https://www2.gov.bc.ca/gov/content/industry/natural-resource-use/natural-resource-permits/christmas-tree-permits",
        by: "Province of BC",
      },
    },
    beyond: {
      town: "Vernon",
      townPath: "/places/in/vernon",
      asks: [
        {
          label: "A late lunch in Vernon on the way down",
          ask: "late lunch in Vernon after skiing SilverStar",
        },
        {
          label: "Things to do in the Okanagan after the mountain",
          ask: "things to do near Vernon after a day at SilverStar",
        },
        {
          label: "A Christmas tree, or Christmas lights, near Vernon",
          ask: "Christmas tree cutting or Christmas lights near Vernon",
        },
      ],
    },
    discoveryAt: "silverstar",
    christmasAt: "silverstar",
    activities: [
      "ski",
      "nordic",
      "tubing",
      "skating",
      "pond-hockey",
      "lessons",
      "programs",
      "non-skier",
    ],
    favourites: true,
  },
  {
    id: "big-white",
    name: "Big White",
    where: "above Kelowna, BC",
    path: "/snow/big-white",
    centre: { latitude: 49.7183, longitude: -118.9306 },
    withinKm: 3.5,
    hero: "bigWhiteGhosts",
    second: "bigWhiteGemLake",
    accent: "#1f6fb2",
    glow: "#8fd8ff",
    onAccent: "#ffffff",
    line: "Snow ghosts, champagne powder and a village you ski right through. Bring your crew. Go have a day.",
    christmasAt: "big-white",
    activities: [
      "ski",
      "nordic",
      "tubing",
      "skating",
      "lessons",
      "programs",
      "non-skier",
    ],
    favourites: false,
  },
  {
    id: "winter-park",
    name: "Winter Park",
    where: "above Fraser, Colorado",
    path: "/snow/winter-park",
    centre: { latitude: 39.8869, longitude: -105.7625 },
    withinKm: 4,
    timeZone: "America/Denver",
    units: "imperial",
    hero: "winterParkVillage",
    second: "winterParkBase",
    accent: "#0b6fb8",
    glow: "#7fd0ff",
    onAccent: "#ffffff",
    line: "Colorado's Playground, ninety minutes from Denver. Bumps, groomers, a gondola and a ski train. Bring your crew. Go have a day.",
    tagline: "Colorado's Playground, 67 miles from Denver",
    asks: [
      "Which lifts and runs are open?",
      "Coffee before first chair",
      "Après with live music",
      "A first-timer day with the kids",
      "Take the ski train from Denver",
      "Where do we eat in Winter Park town?",
    ],
    character: [
      "Mary Jane's bumps, steeps and trees",
      "Beginner-friendly Discovery Park",
      "A ski train from Denver Union Station",
    ],
    practical: {
      stay: [
        {
          label: "Lodging at the resort",
          url: "https://www.winterparkresort.com/plan-your-trip/hotel-lodging",
          by: "Winter Park Resort",
        },
        {
          label: "Deals and packages",
          url: "https://www.winterparkresort.com/plan-your-trip/deals-and-packages",
          by: "Winter Park Resort",
        },
      ],
      passes: [
        {
          label: "Lift tickets and passes",
          url: "https://www.winterparkresort.com/plan-your-trip/lift-tickets-ski-pass",
          by: "Winter Park Resort",
        },
        {
          label: "Ikon Pass at Winter Park",
          url: "https://www.ikonpass.com/en/local-passes/winter-park-resort",
          by: "Ikon Pass",
        },
        {
          label: "Lessons",
          url: "https://www.winterparkresort.com/plan-your-trip/snowboard-ski-lessons",
          by: "Winter Park Resort",
        },
        {
          label: "Rentals",
          url: "https://www.winterparkresort.com/plan-your-trip/snowboard-ski-rentals",
          by: "Winter Park Resort",
        },
      ],
      road: {
        label: "Road conditions on COtrip",
        url: "https://www.cotrip.org",
        by: "Colorado Department of Transportation",
      },
    },
    transit: {
      title: "Take the train: the Winter Park Express",
      photo: "winterParkExpress",
      facts: [
        {
          text: "A seasonal train between Denver Union Station and the resort, run with Amtrak and CDOT.",
          source:
            "https://www.winterparkresort.com/plan-your-trip/getting-here/winter-park-express",
        },
        {
          text: "Dates: December 10, 2026 to April 4, 2027, Thursday to Sunday.",
          source:
            "https://www.winterparkresort.com/plan-your-trip/getting-here/winter-park-express",
        },
        {
          text: "Departs Denver at 7:00 am and the resort at 4:35 pm; about 2.5 hours each way.",
          source:
            "https://www.winterparkresort.com/plan-your-trip/getting-here/winter-park-express",
        },
        {
          text: "The platform is just west of the Moffat Tunnel, steps from the base. Skis and snowboards ride as a carry-on at no extra charge.",
          source:
            "https://www.winterparkresort.com/plan-your-trip/getting-here/winter-park-express",
        },
      ],
      links: [
        {
          label: "Winter Park Express: the resort's page",
          url: "https://www.winterparkresort.com/plan-your-trip/getting-here/winter-park-express",
          by: "Winter Park Resort",
        },
        {
          label: "Tickets on Amtrak",
          url: "https://www.amtrak.com/winterparkexpress",
          by: "Amtrak",
        },
        {
          label: "All the ways to get here",
          url: "https://www.winterparkresort.com/plan-your-trip/getting-here",
          by: "Winter Park Resort",
        },
      ],
    },
    highlights: [
      {
        id: "discovery-park",
        emoji: "🐣",
        title: "Discovery Park",
        vibes: ["learn", "family"],
        quote: "The welcoming slopes of Discovery Park",
        source: "https://www.winterparkresort.com",
      },
      {
        id: "gemini",
        emoji: "🚡",
        title: "Gemini Express",
        vibes: ["learn", "family", "cruise"],
        quote:
          "On the Winter Park side of the mountain, right near the base, and is an excellent way to access beginner terrain like Discovery Park.",
        source: "https://www.winterparkresort.com",
      },
      {
        id: "galloping-goose",
        emoji: "🪿",
        title: "Galloping Goose",
        vibes: ["learn", "family"],
        quote:
          "On the Mary Jane side of the mountain, the Galloping Goose is great for young skiers and riders looking for some practice laps and doesn't require a lift ticket.",
        source: "https://www.winterparkresort.com",
      },
      {
        id: "groomers",
        emoji: "🌲",
        title: "Scenic groomers and tree-lined trails",
        vibes: ["cruise"],
        quote:
          "From easygoing groomers and tree-lined trails to Mary Jane's legendary bumps and wide-open views above trees, every lap offers another way to experience the mountain.",
        source: "https://www.winterparkresort.com",
      },
      {
        id: "mary-jane",
        emoji: "⛰️",
        title: "Mary Jane",
        vibes: ["steep"],
        quote: "Mary Jane's legendary bumps, steeps and trees",
        source: "https://www.winterparkresort.com",
        note: "Opens for skiing and riding Saturday, December 19, 2026",
      },
      {
        id: "railyard",
        emoji: "🛹",
        title: "Railyard terrain parks",
        vibes: ["park"],
        quote:
          "An 18-foot superpipe and more than 80 other innovative, progressive features that we're always re-configuring",
        source:
          "https://www.winterparkresort.com/the-mountain/mountain-information",
      },
      {
        id: "sunspot",
        emoji: "🌄",
        title: "Gondola to The Lodge at Sunspot",
        vibes: ["night", "cruise", "family"],
        quote:
          "Sweeping views of the Continental Divide on the way to The Lodge at Sunspot for dining, drinks, and mountaintop events.",
        source: "https://www.winterparkresort.com",
        note: "Live music Thursday to Saturday nights; free gondola ride after 4 pm",
      },
      {
        id: "tubing",
        emoji: "🛷",
        title: "Coca-Cola Tubing Hill",
        vibes: ["family", "night"],
        quote: "Race down the lanes at Coca-Cola Tubing Hill.",
        note: "GlowNight Tubing runs Thursday to Saturday nights, the resort's family guide says",
        source: "https://www.winterparkresort.com",
      },
      {
        id: "snowcat",
        emoji: "🔥",
        title: "Snowcat and S'mores tour",
        vibes: ["night", "family"],
        quote:
          "Climb inside a heated snowcat cab to learn about the mountain while you take in sunset views, then settle in around the fire at Lunch Rock for some hot cocoa and s'mores.",
        source: "https://www.winterparkresort.com",
      },
    ],
    beyond: {
      town: "Winter Park and Fraser",
      asks: [
        {
          label: "Dinner and a brewery in downtown Winter Park",
          ask: "dinner or a brewery in downtown Winter Park after skiing",
        },
        {
          label: "Hot Sulphur Springs after a ski day",
          ask: "hot springs near Winter Park Colorado",
        },
      ],
    },
    activities: [
      "ski",
      "nordic",
      "tubing",
      "skating",
      "lessons",
      "programs",
      "non-skier",
    ],
    favourites: false,
  },
];

export const destinationById = (
  id: string | undefined,
): MountainDestination | undefined => DESTINATIONS.find((d) => d.id === id);
