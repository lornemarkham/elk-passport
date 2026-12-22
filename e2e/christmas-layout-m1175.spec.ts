import { expect, test, type Page } from "@playwright/test";

/**
 * **Christmas discovery — layout, flow and usability** (M1175): one card
 * standard, three across on a desktop and one-and-a-bit on a phone; rows
 * that scroll sideways without the page doing so; the categories at the top
 * narrowing every section; and Save that never interrupts discovery.
 *
 * Needs the Atlas stand-in (E2E_ATLAS=1, the critic fixture): which rows
 * exist depends on the fixture's dates, so each check runs on whatever rows
 * the page draws and asserts there is at least one.
 *
 * With E2E_ATLAS_WINDOW=1 the stand-in serves the re-dated fixture
 * (`e2e/fixtures/christmas-events/dated-window.mjs`, M1178), so Tomorrow and
 * This weekend are drawn as well, and the last test requires them.
 */

const WITH_ATLAS = process.env.E2E_ATLAS === "1";
const WITH_WINDOW = WITH_ATLAS && process.env.E2E_ATLAS_WINDOW === "1";

/** Each card's width, picture frame and actions, row by row. */
const geometry = (page: Page, row: string) =>
  page
    .getByTestId(`coming-${row}`)
    .getByTestId("find-card")
    .evaluateAll((cards) =>
      cards.map((c) => {
        const r = c.getBoundingClientRect();
        const frame = c
          .querySelector("img, [data-testid='card-frame-empty']")!
          .getBoundingClientRect();
        return {
          width: Math.round(r.width),
          frame: frame.width / frame.height,
          actions: ["save-find", "find-details"].every((id) =>
            c.querySelector(`[data-testid='${id}']`),
          ),
          directions: [...c.querySelectorAll("a")].some((a) =>
            /Directions/.test(a.textContent ?? ""),
          ),
        };
      }),
    );

/**
 * The page has streamed in: while React swaps a streamed boundary into
 * place its content is briefly in the document twice (M1178: a reload read
 * two finders), so wait for one before reading cards.
 */
async function settled(page: Page) {
  await expect(page.getByTestId("finder")).toHaveCount(1);
  await expect(page.getByTestId("finder")).toBeVisible();
}

async function open(page: Page) {
  await page.goto("/christmas?at=vernon");
  await settled(page);
  await expect(page.getByTestId("chip-all")).toBeVisible();
}

test.describe("desktop", () => {
  test.use({ viewport: { width: 1366, height: 900 } });

  test("rows are three equal cards across the content width, with arrows when there is more", async ({
    page,
  }) => {
    test.skip(!WITH_ATLAS, "needs the Atlas stand-in (E2E_ATLAS=1)");
    await open(page);
    const tracks = page.getByTestId("row-track");
    expect(await tracks.count()).toBeGreaterThan(0);
    for (const track of await tracks.all()) {
      const { width, cards, scroll } = await track.evaluate((t) => ({
        width: t.clientWidth,
        scroll: t.scrollWidth,
        cards: [...t.children].map((c) => c.getBoundingClientRect().width),
      }));
      // 16px gaps: three cards and two gaps fill the track exactly, and a
      // lone card is a third of it, never stretched.
      for (const w of cards)
        expect(Math.abs(w - (width - 32) / 3)).toBeLessThan(2);
      const section = track.locator("xpath=..");
      if (scroll > width + 2) {
        await expect(section.getByTestId("row-next")).toBeVisible();
        await expect(section.getByTestId("row-prev")).toBeDisabled();
      } else {
        await expect(section.getByTestId("row-arrows")).toHaveCount(0);
      }
    }
    const scrollable = page
      .getByTestId("row-track")
      .filter({ has: page.getByTestId("find-card").nth(3) })
      .first();
    if (await scrollable.count()) {
      const section = scrollable.locator("xpath=..");
      await scrollable.scrollIntoViewIfNeeded();
      await section.getByTestId("row-next").click();
      await expect
        .poll(() => scrollable.evaluate((t) => t.scrollLeft))
        .toBeGreaterThan(300);
      await expect(section.getByTestId("row-prev")).toBeEnabled();
    }
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      ),
    ).toBeLessThanOrEqual(0);
  });

  test("Save, Directions and View event share one line on every card", async ({
    page,
  }) => {
    test.skip(!WITH_ATLAS, "needs the Atlas stand-in (E2E_ATLAS=1)");
    await open(page);
    const cards = page.getByTestId("row-track").getByTestId("find-card");
    expect(await cards.count()).toBeGreaterThan(0);
    for (const card of (await cards.all()).slice(0, 8)) {
      const save = await card.getByTestId("save-find").boundingBox();
      const view = await card.getByTestId("find-details").boundingBox();
      expect(
        Math.abs(save!.y + save!.height / 2 - (view!.y + view!.height / 2)),
      ).toBeLessThan(4);
      // The picture frame is 16:9, pictured or not.
      const frame = card
        .locator("img, [data-testid='card-frame-empty']")
        .first();
      const box = await frame.boundingBox();
      if (box) expect(box.width / box.height).toBeCloseTo(16 / 9, 1);
    }
  });

  test("a category at the top narrows every section, and is said while scrolling", async ({
    page,
  }) => {
    test.skip(!WITH_ATLAS, "needs the Atlas stand-in (E2E_ATLAS=1)");
    await open(page);
    // The controls are at the top, in the page's header.
    await expect(
      page.getByTestId("discover").getByTestId("categories"),
    ).toBeVisible();
    const chip = page
      .getByTestId("categories")
      .locator('button[data-testid^="chip-"]:not([data-testid="chip-all"])')
      .first();
    const id = (await chip.getAttribute("data-testid"))!.replace("chip-", "");
    const label = (await chip.innerText())
      .replace(/\s*\d+\s*$/, "")
      .replace(/^[^A-Za-z]+/, "")
      .trim();
    await chip.click();
    await expect(page).toHaveURL(new RegExp(`theme=${id}`));
    await expect(page.getByTestId("active-filters")).toContainText(label);
    // Every card in Today, Coming up and Explore's rows says that category.
    const rows = page.locator(
      '[data-testid="also-today"], [data-testid="coming-up"], [data-testid="explore"] [data-testid="row-track"]',
    );
    for (const card of await rows.getByTestId("find-card").all())
      await expect(card.locator("p").first()).toContainText(label);
    // The bar stays in sight down the page.
    await page.getByTestId("christmas-lights").scrollIntoViewIfNeeded();
    await expect(page.getByTestId("active-filters")).toBeInViewport();
    await page.getByTestId("active-clear").click();
    await expect(page).not.toHaveURL(/theme=/);
    await expect(page.getByTestId("active-filters")).toHaveCount(0);
  });

  test("Save marks the card, counts it on the bar, survives a reload and comes off again", async ({
    page,
  }) => {
    test.skip(!WITH_ATLAS, "needs the Atlas stand-in (E2E_ATLAS=1)");
    await open(page);
    const card = page.getByTestId("find-card").first();
    const id = (await card.getAttribute("data-find"))!;
    const save = card.getByTestId("save-find");
    await save.scrollIntoViewIfNeeded();
    const y = await page.evaluate(() => scrollY);
    await save.click();
    await expect(save).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("xmas-nav-count")).toContainText("1");
    await expect(page.getByTestId("pick-tray")).toBeVisible();
    // Discovery is not interrupted: the page stays where it was.
    expect(Math.abs((await page.evaluate(() => scrollY)) - y)).toBeLessThan(4);
    // Every copy of the same event on the page says Saved.
    for (const button of await page
      .locator(`[data-find="${id}"] [data-testid="save-find"]`)
      .all())
      await expect(button).toHaveAttribute("aria-pressed", "true");
    await page.reload();
    await settled(page);
    const again = page
      .locator(`[data-find="${id}"] [data-testid="save-find"]`)
      .first();
    await expect(again).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("xmas-nav-count")).toContainText("1");
    await expect(page.getByTestId("pick-tray-list")).toHaveAttribute(
      "href",
      "/christmas/list",
    );
    await again.click();
    await expect(again).toHaveAttribute("aria-pressed", "false");
    await expect(page.getByTestId("xmas-nav-count")).toHaveCount(0);
  });
});

test.describe("Coming up, every row (dated window)", () => {
  test.use({ viewport: { width: 1366, height: 900 } });

  test("Tomorrow, This weekend and the next two weeks draw the same card", async ({
    page,
  }) => {
    test.skip(
      !WITH_WINDOW,
      "needs the re-dated Atlas stand-in (E2E_ATLAS=1 E2E_ATLAS_WINDOW=1)",
    );
    await open(page);
    const rows = ["tomorrow", "weekend", "soon"] as const;
    const seen = [];
    for (const row of rows) {
      await expect(page.getByTestId(`coming-${row}`)).toBeVisible();
      const cards = await geometry(page, row);
      expect(cards.length, row).toBeGreaterThanOrEqual(3);
      seen.push(...cards);
    }
    const width = seen[0]!.width;
    for (const card of seen) {
      expect(Math.abs(card.width - width)).toBeLessThanOrEqual(1);
      expect(card.frame).toBeCloseTo(16 / 9, 1);
      expect(card.actions).toBe(true);
      expect(card.directions).toBe(true);
    }
  });
});

test.describe("phone", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });

  test("one card and the edge of the next; the row swipes, the page does not", async ({
    page,
  }) => {
    test.skip(!WITH_ATLAS, "needs the Atlas stand-in (E2E_ATLAS=1)");
    await open(page);
    const track = page
      .getByTestId("row-track")
      .filter({ has: page.getByTestId("find-card").nth(1) })
      .first();
    await track.scrollIntoViewIfNeeded();
    const [first, second] = await track.evaluate((t) =>
      [...t.children]
        .slice(0, 2)
        .map((c) => c.getBoundingClientRect().toJSON() as DOMRect),
    );
    expect(first!.width).toBeGreaterThan(390 * 0.7);
    expect(first!.width).toBeLessThan(390 * 0.9);
    // The next card peeks in from the right edge.
    expect(second!.left).toBeLessThan(390);
    await track.evaluate((t) => t.scrollBy({ left: 200 }));
    await expect
      .poll(() => track.evaluate((t) => t.scrollLeft))
      .toBeGreaterThan(0);
    expect(await page.evaluate(() => scrollX)).toBe(0);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      ),
    ).toBeLessThanOrEqual(0);
  });

  test("saving a card does not widen the page (the nav's screen-reader count stays inside its scroller)", async ({
    page,
  }) => {
    test.skip(!WITH_ATLAS, "needs the Atlas stand-in (E2E_ATLAS=1)");
    await open(page);
    const save = page.getByTestId("save-find").first();
    await save.scrollIntoViewIfNeeded();
    await save.click();
    await expect(save).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("xmas-nav-count")).toContainText("1");
    // innerWidth grows with the overflow on a phone, so measure the screen.
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - visualViewport!.width,
      ),
    ).toBeLessThanOrEqual(0);
  });
});
