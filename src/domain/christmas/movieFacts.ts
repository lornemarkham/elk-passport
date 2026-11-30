import { filmById } from "@/lib/movies/catalogue";
import type { ChristmasFilm } from "@/domain/christmas/movies";

/**
 * **What a Christmas film's own page says** (owner brief M1267): a synopsis,
 * its moods, and a trailer that may be embedded.
 *
 * ## Where each fact comes from
 *
 * - **Synopsis and mood** are written here, in Passport's words, from the
 *   films themselves. Nothing is copied from a studio, a database or a
 *   review, and neither makes a claim about where the film can be watched.
 * - **Trailers** are YouTube ids, each found by searching YouTube for the
 *   film and then **confirmed through YouTube's public oEmbed endpoint on
 *   2026-11-30**: the video exists, is titled as that film's trailer (or, for
 *   `clip`, an official preview), and is embeddable (oEmbed refuses
 *   otherwise). They are played with `youtube-nocookie` only when someone
 *   presses play; the still shown before that is YouTube's own thumbnail for
 *   the same video, which is how October has always shown a film. Uploads by
 *   fans or by accounts that are not the rights-holder or an established
 *   trailer archive were passed over, so a few television specials have no
 *   trailer at all rather than a doubtful one.
 * - **Streaming is not here.** See `streaming/`.
 */
export interface FilmFacts {
  readonly synopsis: string;
  /** Words for how it feels, two or three. */
  readonly moods: readonly string[];
  readonly trailerId?: string;
  /** `clip`: an official preview, not a trailer; the page says so. */
  readonly trailerKind?: "trailer" | "clip";
}

export const FACTS: Readonly<Record<string, FilmFacts>> = {
  elf: {
    synopsis:
      "Buddy was raised at the North Pole and has never once doubted that Christmas is the best thing there is. When he learns he is human, he goes to New York to find the father he never met, and turns a cynical city around one cheerful, sticky mistake at a time.",
    moods: ["Silly", "Heartwarming", "Sparkly"],
    trailerId: "14o38xfHlXc",
  },
  "home-alone": {
    synopsis:
      "Eight-year-old Kevin is accidentally left behind when his family flies to Paris for Christmas. Delighted at first, he soon has to defend the house from two burglars with paint cans, tar and a great deal of imagination.",
    moods: ["Mischievous", "Cozy", "Cheering"],
    trailerId: "jEDaVHmw7r4",
  },
  "polar-express": {
    synopsis:
      "On Christmas Eve a boy who is starting to doubt boards a mysterious train bound for the North Pole. The trip is a long, glowing ride through snow and wonder, and it ends with a question about what believing is worth.",
    moods: ["Magical", "Dreamy", "Wonder"],
    trailerId: "TQhRqtt-Fpo",
  },
  "santa-clause": {
    synopsis:
      "Scott Calvin only wanted to get through Christmas Eve with his son. When a stranger falls from his roof he puts on the red suit, and finds the job, and the beard, are now his for good.",
    moods: ["Silly", "Family", "Warm"],
    trailerId: "Bx8FX7etF_8",
  },
  "arthur-christmas": {
    synopsis:
      "Santa's high-tech operation delivers every present but one. Arthur, the clumsy younger son, sets off with his grandfather in the old sleigh to reach a single child before morning.",
    moods: ["Funny", "Clever", "Heartwarming"],
    trailerId: "7tk-WZSqIGQ",
  },
  klaus: {
    synopsis:
      "A spoiled postman is sent to a frozen town where two families have feuded for generations. He teams up with a reclusive toymaker, and their letters and gifts begin the story of Santa Claus.",
    moods: ["Hand-drawn", "Heartwarming", "Tearful"],
    trailerId: "taE3PwurhYM",
  },
  "muppet-christmas-carol": {
    synopsis:
      "Dickens's story told by the Muppets, with Gonzo as the narrator and Michael Caine as a very serious Scrooge. The ghosts, the songs and the jokes sit surprisingly well beside the real sorrow of the tale.",
    moods: ["Musical", "Funny", "Moving"],
    trailerId: "pNo-Q0IDJi0",
  },
  "the-grinch-2018": {
    synopsis:
      "The Grinch lives on a mountain above Whoville and cannot stand Christmas. This bright, speedy telling gives him a dog, a sleigh and a small girl whose wish is bigger than his grudge.",
    moods: ["Bright", "Cheeky", "Cozy"],
    trailerId: "vjnqABgxfO0",
  },
  "grinch-1966": {
    synopsis:
      "The Grinch plans to steal every present, tree and feast in Whoville, so Christmas cannot come. It does anyway. Dr. Seuss's twenty-six-minute special, with Boris Karloff's narration, is the one the rest were made to match.",
    moods: ["Classic", "Short", "Cheering"],
  },
  "charlie-brown-christmas": {
    synopsis:
      "Charlie Brown is gloomy about how commercial Christmas has become and is put in charge of the school play. He comes home with a very small, very bare tree, and the Peanuts gang shows him what it is worth.",
    moods: ["Gentle", "Jazzy", "Wistful"],
    trailerId: "y2YHzfCNyjo",
    trailerKind: "clip",
  },
  "frosty-the-snowman": {
    synopsis:
      "Some children build a snowman, and a magician's old hat brings him to life. With the winter sun getting stronger, Frosty and a girl named Karen head for the North Pole before he melts.",
    moods: ["Nostalgic", "Short", "Sweet"],
    trailerId: "qWBpN9Kb5O4",
    trailerKind: "clip",
  },
  "nightmare-before-christmas": {
    synopsis:
      "Jack Skellington, king of Halloween Town, finds Christmas Town and decides to take it over. His idea of Christmas is a little off, and it takes a rag-doll girl and an unlikely rescue to set things right.",
    moods: ["Spooky-sweet", "Musical", "Stop-motion"],
    trailerId: "wr6N_hZyBCk",
  },
  "wonderful-life": {
    synopsis:
      "On Christmas Eve George Bailey, a good man who gave up his dreams for his town, is ready to end it all. An angel shows him what Bedford Falls would have been like if he had never been born.",
    moods: ["Moving", "Classic", "Tearful"],
    trailerId: "iLR3gZrU2Xo",
  },
  "miracle-on-34th-street": {
    synopsis:
      "A kindly man hired as Macy's Santa insists he is the real one. A little girl who has been taught not to believe, and a courtroom, have to decide.",
    moods: ["Classic", "Warm", "Hopeful"],
    trailerId: "LrQmDsDcYzk",
  },
  "white-christmas": {
    synopsis:
      "Two entertainers and a pair of singing sisters end up at a Vermont inn that has no snow and no guests. They put on a show to save it, and for the general who once led them.",
    moods: ["Musical", "Romantic", "Technicolor"],
    trailerId: "4K2C0gcEV3Q",
  },
  "holiday-inn": {
    synopsis:
      'A singer retires to a Connecticut farm and turns it into an inn that opens only on holidays. It has a new song for each, and "White Christmas" was first sung here, in a love triangle between two song-and-dance men.',
    moods: ["Musical", "Vintage", "Toe-tapping"],
    trailerId: "dcU0o7N2vig",
  },
  "a-christmas-story": {
    synopsis:
      "In 1940s Indiana, Ralphie wants one thing for Christmas: a Red Ryder BB gun. Every adult he asks says he will shoot his eye out, and everything on the way to the tree is a small disaster.",
    moods: ["Nostalgic", "Funny", "Quotable"],
    trailerId: "cfjEZ88NHBw",
  },
  "christmas-vacation": {
    synopsis:
      "Clark Griswold wants the perfect family Christmas, with a mountain of lights and a house full of relatives. Nearly everything that can go wrong does, in the grandest possible way.",
    moods: ["Chaotic", "Laugh-out-loud", "Family-sized"],
    trailerId: "RmEZ72Z5WpA",
  },
  scrooged: {
    synopsis:
      "A hard-hearted TV executive, staging a live Christmas Carol, is visited by three ghosts of his own. Bill Murray plays it as sharp, sour comedy that turns kind by the end.",
    moods: ["Sarcastic", "Dark-comic", "Redemptive"],
    trailerId: "3YjrsSEEreY",
  },
  "jingle-all-the-way": {
    synopsis:
      "On Christmas Eve a busy father races across town for the one toy his son wants, the same one every other parent is after. The mall becomes a battlefield, and the dad has to choose what he is really there for.",
    moods: ["Frantic", "Silly", "Family"],
    trailerId: "jhJYMEzQA-Q",
  },
  "red-one": {
    synopsis:
      "Santa has been kidnapped on Christmas Eve, and the head of North Pole security has to team up with a bounty hunter to save him. It is an action-comedy, big, loud and aimed at a family that likes a chase.",
    moods: ["Action", "Big", "Playful"],
    trailerId: "U8XH3W0cMss",
  },
  "that-christmas": {
    synopsis:
      "A snowstorm hits a seaside English village in the days before Christmas. A group of neighbours and children, and one Santa with a secret, all have wishes riding on it, and the storm brings them together.",
    moods: ["Animated", "Cozy", "Ensemble"],
    trailerId: "SiCTXSwqzkw",
  },
  noelle: {
    synopsis:
      "Santa's daughter takes over the family business when her brother panics and vanishes. She sets out to find him, and ends up learning that being Santa means more than the suit.",
    moods: ["Sweet", "Lighthearted", "Magical"],
    trailerId: "frEqqQcbiPg",
  },
  spirited: {
    synopsis:
      "A musical Christmas Carol told from the ghosts' side: they choose one stubborn man a year to haunt, and this year's target fights back. Will Ferrell and Ryan Reynolds make a very funny pair of opposites.",
    moods: ["Musical", "Witty", "Big-hearted"],
    trailerId: "tnAJntI3NNs",
  },
  "while-you-were-sleeping": {
    synopsis:
      "A lonely subway token-seller saves a commuter from the tracks, and the hospital takes her for his fiancée. By Christmas she has fallen for the whole family, and perhaps for his brother.",
    moods: ["Romantic", "Cozy", "Charming"],
    trailerId: "nsJxyUvkB_E",
  },
  "the-holiday": {
    synopsis:
      "Two women, one in England and one in California, swap homes to escape heartbreak over Christmas. Each finds an unexpected friend, a new neighbour and a better idea of what she wants.",
    moods: ["Romantic", "Cozy", "Easy"],
    trailerId: "wk9caHO3pW0",
  },
  "the-family-stone": {
    synopsis:
      "Everett brings his uptight girlfriend home to meet a warm, noisy and very opinionated family. It goes badly, then better, and the film becomes more tender than the first scene lets on.",
    moods: ["Ensemble", "Awkward", "Bittersweet"],
    trailerId: "ps8DhuMfScQ",
  },
  "last-christmas": {
    synopsis:
      "Kate is a London Christmas-shop elf whose year has gone wrong in every way. A charming stranger keeps turning up, and George Michael's songs carry the rest.",
    moods: ["Romantic", "Bittersweet", "Twisty"],
    trailerId: "z9CEIcmWmtA",
  },
  "happiest-season": {
    synopsis:
      "Abby plans to propose at her girlfriend's family Christmas, and then learns that Harper has never told them they are a couple. It is a warm comedy about being yourself at home.",
    moods: ["Romantic", "Funny", "Honest"],
    trailerId: "h58HkQV1gHY",
  },
  "love-actually": {
    synopsis:
      "Ten stories of love in London in the five weeks before Christmas: a prime minister, a widower, a writer, a pair of stand-ins. They tie together at the airport at the end.",
    moods: ["Romantic", "Ensemble", "Tearful"],
    trailerId: "H9Z3_ifFheQ",
  },
};

/** A film's facts, with October's own trailer where Christmas reuses its film. */
export function factsFor(film: ChristmasFilm): FilmFacts {
  const own = FACTS[film.id];
  const trailerId =
    own?.trailerId ??
    film.trailerId ??
    (filmById(film.id) ? filmById(film.id)?.trailerId : undefined);
  return {
    synopsis: own?.synopsis ?? film.line,
    moods: own?.moods ?? [],
    ...(trailerId ? { trailerId } : {}),
    ...(own?.trailerKind ? { trailerKind: own.trailerKind } : {}),
  };
}

/** Who it suits, in words a parent can use. From the certification, not guessed. */
export function ageLine(film: ChristmasFilm): string {
  const code = film.certification?.code;
  if (film.audience === "kids") {
    if (code === "G") return "All ages";
    if (code === "PG") return "Family — best from about 6";
    return "Family — all ages (made for television)";
  }
  if (film.audience === "teens")
    return code === "PG"
      ? "Older children and up — PG"
      : "Teens and up — PG-13";
  return code === "R" ? "Grown-ups only — rated R" : "Teens and up — PG-13";
}

export const trailerThumb = (id: string) =>
  `https://img.youtube.com/vi/${id}/hqdefault.jpg`;
