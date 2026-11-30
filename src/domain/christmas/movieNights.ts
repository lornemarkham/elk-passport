import { FILMS, filmFor, type ChristmasFilm } from "@/domain/christmas/movies";

/**
 * **Christmas evenings built around a film** (owner brief M1267) — the
 * October Movie Night idea, which was "a night, not a title", grown into
 * whole evenings.
 *
 * An evening is a few films and the things that make a night of them:
 * something to eat and drink, something to do before or after, a place in
 * town to go if you would rather go out. **They are ideas, never listings**:
 * no venue, price, hours or showtime is stated (a test keeps it so). Where
 * the evening opens a real place, it links to the part of Christmas that
 * finds one through Atlas: the lights map, this year's events, the planner.
 */
export interface Door {
  readonly label: string;
  /** A path inside Passport, completed with the visitor's place on the page. */
  readonly href: string;
}

export interface Evening {
  readonly id: string;
  readonly title: string;
  readonly emoji: string;
  readonly line: string;
  readonly who: string;
  /** In watching order. */
  readonly films: readonly string[];
  readonly snack: string;
  readonly drink: string;
  readonly dinner: string;
  readonly bake: string;
  readonly game: string;
  readonly tradition: string;
  /** Only where it fits: a couple's idea. */
  readonly couples?: string;
  /** Art colours for the evening's own tile. */
  readonly art: readonly [string, string];
  readonly doors: readonly Door[];
}

const LIGHTS: Door = {
  label: "Find lights to drive past",
  href: "/christmas/lights",
};
const EVENTS: Door = { label: "See what's on near you", href: "/christmas" };
const EAT: Door = {
  label: "Somewhere to eat first",
  href: "/christmas/dining",
};
const OUT: Door = {
  label: "Make it a night out",
  href: "/christmas/itinerary?say=dinner+and+a+movie",
};

export const EVENINGS: readonly Evening[] = [
  {
    id: "family-movie-night",
    title: "Family Christmas movie night",
    emoji: "🍿",
    line: "Pyjamas, one big blanket and a film everyone from five to eighty-five can enjoy.",
    who: "The whole family",
    films: ["elf", "polar-express"],
    snack: "Popcorn tossed with cinnamon sugar, and a bowl of clementines",
    drink: "Hot chocolate with a candy cane to stir it",
    dinner: "Pizza night, or a pot of chili that can sit on the stove",
    bake: "Slice-and-bake sugar cookies, decorated during the opening credits",
    game: "Spot-the-detail: everyone calls out the first Christmas thing in each scene",
    tradition: "Open one present early: new pyjamas, for tonight",
    art: ["#0f3b2b", "#b3242f"],
    doors: [EVENTS, EAT],
  },
  {
    id: "romantic-christmas-evening",
    title: "A romantic Christmas evening",
    emoji: "🕯️",
    line: "Candles, something warm to drink and a film that ends with a kiss in the snow.",
    who: "Two",
    films: ["the-holiday", "white-christmas"],
    snack: "A small board of cheese, crackers and clementines",
    drink: "Mulled cider or spiked hot chocolate, warmed in a pot",
    dinner: "A long dinner at home, or a table for two before the film",
    bake: "Shortbread or truffles, rolled together",
    game: "Trade a card each, to be opened on Christmas morning",
    couples:
      "Dance one song in the living room when the film's dance scene comes on",
    tradition: "Trim a very small tree together, with the lights off",
    art: ["#4a1230", "#d4586a"],
    doors: [LIGHTS, EAT, OUT],
  },
  {
    id: "christmas-comedy-marathon",
    title: "Christmas comedy marathon",
    emoji: "😂",
    line: "Three funny films, one couch, and every line you already know.",
    who: "Teens and grown-ups",
    films: ["christmas-vacation", "scrooged", "a-christmas-story"],
    snack: "Anything out of a bowl: popcorn, pretzels, candy canes",
    drink: "Eggnog, a big pot of hot cider or a root-beer float",
    dinner: "Takeout and a deliberately bad sweater, the worse the better",
    bake: "Gingerbread, with a house that is allowed to collapse",
    game: "Bingo: every cliché, every quote, a prize for the first line",
    tradition: "Vote on the ugliest Christmas sweater in the room",
    art: ["#7a1722", "#e3a83b"],
    doors: [EVENTS],
  },
  {
    id: "lights-and-hot-chocolate",
    title: "Christmas lights and hot chocolate",
    emoji: "✨",
    line: "A drive past the best lit-up streets, home to a mug, and a short film to finish.",
    who: "Family or couples",
    films: ["charlie-brown-christmas", "the-grinch-2018"],
    snack: "Shortbread and a plate of mandarins",
    drink: "Hot chocolate in a flask for the car, and the proper mugs at home",
    dinner: "Soup and grilled cheese before you go, on your own table",
    bake: "A tray of cookies in the oven for when you get back",
    game: "Count the inflatables: first to twenty picks the film",
    couples:
      "Park for ten minutes at the best one with the engine running and the heat on",
    tradition: "Rate each house's lights out of five, and keep the scores",
    art: ["#12304f", "#e3a83b"],
    doors: [LIGHTS, EVENTS],
  },
  {
    id: "baking-and-a-classic",
    title: "Christmas baking and a classic movie",
    emoji: "🍪",
    line: "Flour on the counter and an old favourite playing while the oven does the work.",
    who: "Any age",
    films: ["miracle-on-34th-street", "wonderful-life"],
    snack: "Whatever comes out of the oven first",
    drink: "Warm milk with honey, or tea with a splash of something",
    dinner: "Something simple that cooks while you bake",
    bake: "Gingerbread people and a tray of shortbread — dough made before the film starts",
    game: "A cookie-decorating contest, with the film's characters as the theme",
    tradition: "Wrap a plate of the cookies for a neighbour",
    art: ["#241713", "#a63a2a"],
    doors: [EVENTS],
  },
  {
    id: "little-ones-snow-night",
    title: "A cozy night for little ones",
    emoji: "⛄",
    line: "Short, gentle and finished before bedtime, with a story and a sleepy mug at the end.",
    who: "Children under seven",
    films: ["grinch-1966", "frosty-the-snowman", "charlie-brown-christmas"],
    snack: "Banana “snowmen” with chocolate-chip eyes",
    drink: "Warm milk with a pinch of cinnamon",
    dinner: "Breakfast for dinner: pancakes shaped like stars",
    bake: "No-bake snowballs, rolled in coconut",
    game: "Build a snowman out of whatever is in the toy box",
    tradition: "Read one Christmas book in bed after the film",
    art: ["#12304f", "#5fb4d8"],
    doors: [EVENTS],
  },
];

export const isEvening = (id: string | undefined): id is string =>
  EVENINGS.some((e) => e.id === id);

export const eveningById = (id: string | undefined): Evening | undefined =>
  EVENINGS.find((e) => e.id === id);

export const eveningHref = (id: string) => `/christmas/movies/night/${id}`;

/** The films of an evening, in order, as films. A missing id is dropped. */
export const eveningFilms = (e: Evening): ChristmasFilm[] =>
  e.films.flatMap((id) => filmFor(id) ?? []);

/** Total time on the couch: the films, plus the interval between them. */
export function eveningMinutes(e: Evening): number {
  const fs = eveningFilms(e);
  return fs.reduce((n, f) => n + f.runtimeMinutes, 0) + 15 * (fs.length - 1);
}

/** Evenings a film appears in. */
export const nightsWith = (film: ChristmasFilm): Evening[] =>
  EVENINGS.filter((e) => e.films.includes(film.id));

/** A film's evening to lead with: the first, else a family one. */
export const eveningFor = (film: ChristmasFilm): Evening | undefined =>
  nightsWith(film)[0];

export const ALL_FILM_IDS = new Set(FILMS.map((f) => f.id));
