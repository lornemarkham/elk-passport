// A stand-in for TMDB's search and watch-provider endpoints, for the Christmas
// movies availability spec. `node e2e/support/tmdb-mock.mjs 3141`, then start
// Passport with TMDB_API_KEY=mock-key TMDB_API_BASE=http://127.0.0.1:3141.
// Four films are known; every other search finds nothing (→ "not confirmed").
// Home Alone is on a US service only, which must never read as Canadian.
import http from "node:http";

const prov = (id, name) => ({
  provider_id: id,
  provider_name: name,
  logo_path: `/mock${id}logo.jpg`,
});
const FILMS = {
  Elf: {
    id: 1,
    year: "2003-10-09",
    CA: {
      link: "https://www.themoviedb.org/movie/1-elf/watch?locale=CA",
      flatrate: [prov(230, "Crave")],
      rent: [prov(2, "Apple TV")],
      buy: [prov(2, "Apple TV")],
    },
  },
  "Home Alone": {
    id: 2,
    year: "1990-11-16",
    US: { flatrate: [prov(337, "Disney Plus")] },
  },
  "It's a Wonderful Life": {
    id: 3,
    year: "1946-12-20",
    CA: {
      link: "https://www.themoviedb.org/movie/3-its-a-wonderful-life/watch?locale=CA",
      ads: [prov(73, "Tubi TV")],
      rent: [prov(3, "Google Play Movies")],
    },
  },
  Klaus: {
    id: 4,
    year: "2019-11-08",
    CA: {
      link: "https://www.themoviedb.org/movie/4-klaus/watch?locale=CA",
      flatrate: [prov(8, "Netflix")],
    },
  },
};

const port = Number(process.argv[2] ?? 3141);
http
  .createServer((req, res) => {
    const u = new URL(req.url, "http://x");
    res.setHeader("content-type", "application/json");
    if (u.pathname === "/search/movie") {
      const q = u.searchParams.get("query");
      const f = FILMS[q];
      return res.end(
        JSON.stringify({
          results: f ? [{ id: f.id, title: q, release_date: f.year }] : [],
        }),
      );
    }
    const m = u.pathname.match(/^\/movie\/(\d+)\/watch\/providers$/);
    const f = m && Object.values(FILMS).find((x) => x.id === Number(m[1]));
    if (!f) return res.writeHead(404).end("{}");
    const { CA, US } = f;
    res.end(
      JSON.stringify({
        id: f.id,
        results: { ...(CA && { CA }), ...(US && { US }) },
      }),
    );
  })
  .listen(port, "127.0.0.1", () => console.log(`tmdb mock on ${port}`));
