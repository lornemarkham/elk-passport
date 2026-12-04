import { expect, test } from "@playwright/test";

/**
 * **Christmas movies, the season's best, and a list that names things**
 * (owner brief M1064), on a phone. `E2E_ATLAS=1` means an Atlas stand-in
 * serves real listings (the production corpus of 2026-11-23 was used).
 */
const WITH_ATLAS = process.env.E2E_ATLAS === "1";

test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
});

test("movie night: who's watching, three picks, a film page that stays in Go Have A Day", async ({
  page,
}) => {
  await page.goto("/christmas/movies?at=vernon");
  for (const shelf of ["family", "comedy", "romance", "classic", "animated"])
    await expect(page.getByTestId(`shelf-${shelf}`)).toBeVisible();
  await expect(page.getByTestId("no-streaming")).toContainText(
    "we won't guess",
  );
  await page.getByTestId("who-family").click();
  const three = page.getByTestId("three").getByTestId("film");
  await expect(three).toHaveCount(3);
  const first = await three.first().getAttribute("data-film");
  await page.getByTestId("three-more").click();
  await expect(three.first()).not.toHaveAttribute("data-film", first!);
  const id = (await three.first().getAttribute("data-film"))!;
  await three.first().getByTestId("open-film").click();
  await expect(page).toHaveURL(new RegExp(`/christmas/movies/${id}`));
  await expect(page.getByTestId("film-page")).toHaveAttribute("data-film", id);
  await expect(page.getByTestId("synopsis")).not.toBeEmpty();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
});

test("the front is curated: evenings, no link leaves the site, search finds the rest", async ({
  page,
}) => {
  await page.goto("/christmas/movies?at=vernon");
  await expect(page.getByTestId("evening")).toHaveCount(6);
  // Nothing on the page sends a visitor to another site.
  const external = await page
    .locator('main a[href^="http"]')
    .evaluateAll((as) =>
      as
        .map((a) => (a as HTMLAnchorElement).href)
        .filter((h) => !h.startsWith(location.origin)),
    );
  expect(external).toEqual([]);
  await page.getByTestId("movie-search").fill("polar");
  await page.getByTestId("movie-search-go").click();
  const results = page.getByTestId("catalogue-results");
  await expect(results.getByTestId("film")).toHaveCount(1);
  await expect(results.getByTestId("film")).toHaveAttribute(
    "data-film",
    "polar-express",
  );
});

test("a whole evening: films in order, the rest of the night, saved to My Christmas", async ({
  page,
}) => {
  await page.goto("/christmas/movies?at=vernon");
  await page.getByTestId("evening").first().click();
  await expect(page.getByTestId("night-page")).toBeVisible();
  await expect(
    page.getByTestId("night-films").getByTestId("film"),
  ).not.toHaveCount(0);
  for (const s of ["before", "during", "between", "after"])
    await expect(page.getByTestId(`step-${s}`)).toBeVisible();
  const title = (await page.locator("h1").innerText()).replace(/^\S+\s/, "");
  await page.getByTestId("save-night").click();
  await expect(page.getByTestId("save-night")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.goto("/christmas/list");
  const saved = page.getByTestId("saved-night");
  await expect(saved).toHaveCount(1);
  await expect(saved).toContainText(title.trim());
});

test("Christmas says what each kind holds near here, and reaches movies from a way in", async ({
  page,
}) => {
  test.skip(!WITH_ATLAS, "needs the Atlas stand-in");
  // Owner brief M1128: the season's kinds are the discovery chips, each
  // with how many there are; a kind with none is said, never hidden.
  await page.goto("/christmas?at=vernon#discover");
  const chips = page.getByTestId("categories");
  await expect(chips.getByTestId("chip-all")).toContainText(/\d+/);
  // M1175: the kinds are said once, at the top, for the whole page.
  const said = await page.getByTestId("filters").innerText();
  for (const label of ["Christmas markets", "Holiday lights", "Santa"])
    expect(said).toContain(label);
  await page.getByTestId("way-cozy").click();
  await expect(page).toHaveURL(/\/christmas\/for\/cozy/);
  await page.locator('a[href*="/christmas/movies"]').first().click();
  await expect(page).toHaveURL(/\/christmas\/movies/);
});

test("My Christmas List names what was added on this phone, and lets it go", async ({
  page,
}) => {
  test.skip(!WITH_ATLAS, "needs the Atlas stand-in");
  await page.goto("/christmas?at=vernon");
  const card = page.locator("article:has([data-testid=save-find])").first();
  const title = (await card.locator("h3").innerText()).trim();
  await card.getByTestId("save-find").click();
  await page.goto("/christmas/list");
  const added = page.getByTestId("list-added-item");
  await expect(added).toHaveCount(1);
  await expect(added).toContainText(title);
  await page.getByTestId("list-added-remove").click();
  await expect(added).toHaveCount(0);
});

test("film cards are picture-first: the trailer's own still, details, and no sideways page", async ({
  page,
}) => {
  await page.goto("/christmas/movies?at=vernon");
  await expect(page.getByTestId("featured")).toBeVisible();
  const shelf = page.getByTestId("shelf-classic");
  await shelf.scrollIntoViewIfNeeded();
  const wonderful = shelf.locator('[data-film="wonderful-life"]');
  await expect(wonderful.getByTestId("film-still")).toHaveAttribute(
    "data-still",
    "trailer",
  );
  await expect(wonderful).toContainText(/about \d+ min/);
  await expect(wonderful.getByTestId("rating")).toBeVisible();
  await wonderful.getByTestId("open-film").click();
  await expect(page).toHaveURL(/\/christmas\/movies\/wonderful-life/);
  // Real public-domain poster beside the story; trailer plays in place.
  await expect(page.getByTestId("age")).not.toBeEmpty();
  await page.getByTestId("trailer-play").click();
  await expect(page.getByTestId("trailer-embed")).toHaveAttribute(
    "src",
    /youtube-nocookie\.com\/embed\//,
  );
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
});

/**
 * **Canadian streaming availability** (M1078). Without a key the page must
 * say "not confirmed" and still give a working Canadian link. With
 * `E2E_TMDB_MOCK=1`, Passport runs against `e2e/support/tmdb-mock.mjs`.
 */
const WITH_TMDB = process.env.E2E_TMDB_MOCK === "1";

test("without a streaming source, a film says not confirmed, claims nothing and sends nobody to an aggregator", async ({
  page,
}) => {
  test.skip(WITH_TMDB, "runs only against a server with no TMDB key");
  await page.goto("/christmas/movies?at=vernon");
  const film = page.locator('[data-testid="shelf-family"] [data-film="elf"]');
  await expect(film.getByTestId("availability")).toHaveAttribute(
    "data-status",
    "unknown",
  );
  await expect(film.getByTestId("availability-headline")).toHaveText(
    "Availability not confirmed",
  );
  await expect(page.getByTestId("shelf-streaming")).toHaveCount(0);
  await page.goto("/christmas/movies/elf?at=vernon");
  await expect(page.getByTestId("unknown-note")).toBeVisible();
  await expect(page.getByTestId("checked-at")).toHaveCount(0);
  // The only way out is a service the visitor picks, and it says "Search".
  await expect(page.getByTestId("watch-on")).toHaveCount(0);
  await page.getByTestId("service-crave").click();
  const go = page.getByTestId("watch-on-crave");
  await expect(go).toHaveText(/Search Crave/);
  await expect(go).toHaveAttribute("href", /^https:\/\/www\.crave\.ca\//);
  await expect(page.locator('a[href*="justwatch"]')).toHaveCount(0);
  // The choice survives a reload (kept on this device).
  await page.reload();
  await expect(page.getByTestId("watch-on-crave")).toBeVisible();
  // "Only what I can stream" never appears with nothing to filter by.
  await page.goto("/christmas/movies?at=vernon&who=family&stream=1");
  await expect(page.getByTestId("only-streaming")).toHaveCount(0);
  await expect(page.getByTestId("stream-unconfirmed")).toBeVisible();
  await expect(page.getByTestId("three").getByTestId("film")).toHaveCount(3);
});

test("with availability: Canadian offers in their own words, dated, never US-only", async ({
  page,
}) => {
  test.skip(!WITH_TMDB, "needs the TMDB stand-in");
  await page.goto("/christmas/movies/elf?at=vernon");
  const where = page.getByTestId("watch-panel");
  await expect(where).toHaveAttribute("data-status", "offers");
  await expect(where.getByTestId("offers-subscription")).toContainText("Crave");
  await expect(where.getByTestId("offers-rent")).toContainText("Apple TV");
  await expect(where.getByTestId("offers-free-ads")).toHaveCount(0);
  await expect(where.getByTestId("checked-line")).toContainText(
    /Checked \w+ \d+/,
  );
  // Where the service lists it the button says Watch; elsewhere, Search.
  await page.getByTestId("service-crave").click();
  await page.getByTestId("service-netflix").click();
  await expect(page.getByTestId("watch-on-crave")).toHaveText(/Watch on Crave/);
  await expect(page.getByTestId("watch-on-netflix")).toHaveText(
    /Search Netflix/,
  );
  await expect(
    page.locator('a[href*="themoviedb"], a[href*="justwatch"]'),
  ).toHaveCount(0);

  // Free with ads is not "included"; renting is not free.
  await page.goto("/christmas/movies/wonderful-life?at=vernon");
  const wl = page.getByTestId("watch-panel");
  await expect(wl.getByTestId("offers-free-ads")).toContainText("Tubi");
  await expect(wl.getByTestId("offers-subscription")).toHaveCount(0);
  await expect(wl.getByTestId("offers-rent")).toContainText("Google Play");

  // A film only a US service carries is not Canadian availability.
  await page.goto("/christmas/movies/home-alone?at=vernon");
  const ha = page.getByTestId("watch-panel");
  await expect(ha).toHaveAttribute("data-status", "none");
  await expect(ha.getByTestId("offers")).toHaveCount(0);
  await expect(ha.getByTestId("none-note")).toContainText("No Canadian");
});

test("with availability: a streaming shelf and an only-streaming filter", async ({
  page,
}) => {
  test.skip(!WITH_TMDB, "needs the TMDB stand-in");
  await page.goto("/christmas/movies?at=vernon");
  const shelf = page.getByTestId("shelf-streaming");
  await expect(shelf).toBeVisible();
  await expect(shelf.getByTestId("film")).toHaveCount(3);
  for (const f of await shelf.getByTestId("film").all())
    await expect(f.getByTestId("availability")).toHaveAttribute(
      "data-streams",
      "true",
    );
  await page.goto("/christmas/movies?at=vernon&who=family");
  await page.getByTestId("only-streaming").click();
  await expect(page).toHaveURL(/stream=1/);
  const picks = page.getByTestId("three").getByTestId("film");
  await expect(picks).toHaveCount(2);
  for (const f of await picks.all())
    await expect(f.getByTestId("availability")).toHaveAttribute(
      "data-streams",
      "true",
    );
});

test("Christmas movies are one tap from the main page, in the bar and in a band under the filters", async ({
  page,
}) => {
  await page.goto("/christmas?at=vernon");
  const band = page.getByTestId("movies-band");
  await expect(band).toBeVisible();
  await expect(band.getByTestId("poster").first()).toBeVisible();
  // Even with a category chosen, the band is not filtered away.
  await page.goto("/christmas?at=vernon&theme=food");
  await expect(page.getByTestId("movies-band")).toBeVisible();
  await page.getByTestId("movies-band-link").click();
  await expect(page).toHaveURL(/\/christmas\/movies/);
  await expect(page.getByTestId("shelf-new")).toBeVisible();
  await page.goto("/christmas?at=vernon");
  await page.getByTestId("xmas-nav-movies").click();
  await expect(page).toHaveURL(/\/christmas\/movies/);
});

test("when img.youtube.com is unreachable, no poster or trailer is left a broken frame", async ({
  page,
}) => {
  // Seen on production 2026-12-02 (M1359): the Poster fell back to its key
  // art, the trailer plates beside it kept a failed image.
  await page.route("**/img.youtube.com/**", (route) => route.abort());
  await page.goto("/christmas/movies?at=vernon");
  await expect(page.getByTestId("shelf-family")).toBeVisible();
  await page.waitForLoadState("load");
  await page.waitForTimeout(1500);
  const broken = await page.evaluate(
    () =>
      [...document.images].filter(
        (i) => i.complete && i.naturalWidth === 0 && i.offsetParent !== null,
      ).length,
  );
  expect(broken).toBe(0);
  // The trailer is still offered: its plate, badge and label stay.
  await expect(page.getByTestId("trailer-play").first()).toBeVisible();
});
