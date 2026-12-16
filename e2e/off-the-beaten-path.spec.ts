import { expect, test } from "@playwright/test";

test.describe("Off the Beaten Path — Avaware", () => {
  test("the page meets Brad, lists courses, booking and says what is unpublished", async ({
    page,
  }) => {
    await page.goto("/off-the-beaten-path/avaware");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Learn the mountain",
    );
    await expect(page.getByTestId("otbp-meet")).toContainText("Bradley Atkins");
    await expect(page.getByTestId("otbp-courses")).toContainText(
      "Upcoming courses",
    );
    await expect(page.getByTestId("otbp-prereq")).toContainText(
      "brad@avaware.ca",
    );
    await expect(
      page
        .getByTestId("otbp-booking")
        .getByRole("link", { name: /Course calendar/ }),
    ).toHaveAttribute("href", /avaware\.ca\/event-list/);
    // Nothing personal is public until approved.
    await expect(page.getByTestId("otbp-videos")).toHaveCount(0);
    await expect(page.getByTestId("otbp-photos")).toHaveCount(1);
    await expect(page.getByTestId("otbp-meet").locator("img")).toHaveCount(1);
    await expect(page.getByTestId("otbp-recommendation")).toHaveCount(0);
  });

  test("save toggles and persists on this device", async ({ page }) => {
    await page.goto("/off-the-beaten-path/avaware");
    const save = page.getByTestId("otbp-save");
    await expect(save).toHaveAttribute("aria-pressed", "false");
    await save.click();
    await expect(save).toHaveAttribute("aria-pressed", "true");
    await page.reload();
    await expect(page.getByTestId("otbp-save")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  test("discoverable from SilverStar, Snow Day, the index and /local", async ({
    page,
  }) => {
    for (const [path, id] of [
      ["/snow/silverstar", "silverstar-otbp"],
      ["/snow", "snow-otbp"],
      ["/off-the-beaten-path", "otbp-list"],
    ] as const) {
      await page.goto(path);
      const card = page.getByTestId(id).getByTestId("otbp-card").first();
      await expect(card).toContainText("Avaware");
      await expect(card).toHaveAttribute(
        "href",
        "/off-the-beaten-path/avaware",
      );
    }
    await page.goto("/local");
    await expect(
      page.getByTestId("local-featured").getByRole("link"),
    ).toHaveAttribute("href", "/off-the-beaten-path/avaware");
  });

  test("unknown slug is a 404", async ({ page }) => {
    expect((await page.goto("/off-the-beaten-path/nope"))?.status()).toBe(404);
  });

  test("on a mountain, a featured experience is one equal card, not a banner", async ({
    page,
  }) => {
    // Owner brief M1965 (Operation First Chair): "Remove oversized individual
    // business banners. Bradley and AvaWare remain discoverable as equal
    // cards alongside other experiences." This supersedes the M1926 wide card.
    await page.setViewportSize({ width: 1280, height: 900 });
    // M1975: a mountain page shows one category at a time; this row is in Nearby.
    await page.goto("/snow/silverstar?view=nearby");
    await expect(
      page.getByRole("heading", { name: "Off the beaten path" }),
    ).toBeVisible({ timeout: 30_000 });
    const row = page.getByTestId("silverstar-otbp");
    const box = await row.boundingBox();
    const card = await row.getByTestId("otbp-card").boundingBox();
    expect(card!.width).toBeLessThan(box!.width * 0.4);
    // It sits beside other things off the beaten path, the same size.
    const other = await row.getByTestId("poster-card").first().boundingBox();
    expect(Math.abs(other!.width - card!.width)).toBeLessThan(4);
  });

  test("Been there. Done that.: signed-out visitors are sent to sign in", async ({
    page,
  }) => {
    await page.goto("/off-the-beaten-path/avaware");
    await expect(page.getByTestId("otbp-did-this")).toBeVisible();
    const sec = page.getByTestId("otbp-been-there");
    await expect(
      sec.getByRole("heading", { name: "Been there. Done that." }),
    ).toBeVisible();
    await expect(
      sec.getByRole("link", { name: /Sign in to say you did this/ }),
    ).toHaveAttribute("href", /\/auth\?next=%2Foff-the-beaten-path%2Favaware/);
  });

  test("a signed-in person records it, shares it and removes it", async ({
    page,
  }) => {
    // The server is covered by the route test; here the browser is.
    let mine: Record<string, unknown> | null = null;
    const view = () => ({
      signedIn: true,
      admin: false,
      published: [],
      mine,
    });
    await page.route(
      "**/api/off-the-beaten-path/avaware/stories",
      async (r) => {
        if (r.request().method() === "POST") {
          const b = r.request().postDataJSON();
          if (b.action === "remove") mine = null;
          else
            mine = {
              id: "s1",
              name: b.name,
              text: b.text,
              doneOn: b.doneOn,
              share: b.share,
              status: b.share ? "pending" : "private",
            };
        }
        await r.fulfill({ json: view() });
      },
    );
    await page.goto("/off-the-beaten-path/avaware");
    await page.getByTestId("otbp-did-this").click();
    const form = page.getByTestId("otbp-form");
    await expect(form).toBeVisible();
    await expect(page.getByTestId("otbp-private")).toBeChecked();
    await page.getByTestId("otbp-save-story").click();
    await expect(page.getByTestId("otbp-mine")).toContainText("You did this");
    await expect(page.getByTestId("otbp-story-msg")).toContainText(
      "Only you can see this",
    );

    await page.getByTestId("otbp-edit").click();
    await page
      .getByTestId("otbp-text")
      .fill("Two days that felt safe and fun.");
    await page.getByTestId("otbp-date").fill("2026-03-01");
    await page.getByTestId("otbp-public").check();
    await page.getByTestId("otbp-name").fill("Lorne");
    await page.getByTestId("otbp-save-story").click();
    await expect(page.getByTestId("otbp-mine")).toContainText("looked over");

    page.once("dialog", (d) => d.accept());
    await page.getByTestId("otbp-remove").click();
    await expect(page.getByTestId("otbp-story-msg")).toContainText("Removed");
  });
});

test.describe("Off the Beaten Path — on a 390px phone", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  // QA-9bc49a27b1640f6c: the section made the page 442px wide on a 390px screen.
  for (const path of ["/snow", "/snow/silverstar", "/off-the-beaten-path"]) {
    test(`${path} never scrolls sideways`, async ({ page }) => {
      // A mountain page shows one category at a time: the cards are in Nearby.
      await page.goto(
        path === "/snow/silverstar" ? `${path}?view=nearby` : path,
      );
      await expect(page.getByTestId("otbp-card").first()).toBeVisible();
      const over = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      );
      expect(over).toBeLessThanOrEqual(0);
    });
  }
});

test.describe("Discover: one Off the beaten path section", () => {
  test("one section, no banner, real photographs, whole card links, retains the invitation", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/discovery");
    const section = page.getByTestId("off-beaten-path");
    await expect(section).toBeVisible({ timeout: 30_000 });
    await expect(
      page.getByRole("heading", { name: "Off the beaten path" }),
    ).toHaveCount(1);
    await expect(page.getByTestId("local-insiders")).toHaveCount(0);
    await expect(page.getByTestId("discover-otbp")).toHaveCount(0);
    await expect(section.getByTestId("share-something")).toBeVisible();
    await expect(section.getByTestId("obp-see-all")).toBeVisible();
    const cards = section.getByTestId("obp-card");
    const n = await cards.count();
    expect(n).toBeGreaterThan(0);
    const boxes = [];
    for (let i = 0; i < Math.min(n, 3); i++) {
      const card = cards.nth(i);
      await expect(card.locator("img")).toHaveCount(1);
      await expect(card).toHaveAttribute("href", /^\//);
      boxes.push(await card.boundingBox());
    }
    // Equal cards, side by side.
    for (const b of boxes) {
      expect(Math.abs(b!.height - boxes[0]!.height)).toBeLessThan(2);
      expect(Math.abs(b!.width - boxes[0]!.width)).toBeLessThan(2);
      expect(b!.width).toBeLessThan(500);
    }
    if (boxes.length > 1)
      expect(Math.abs(boxes[1]!.y - boxes[0]!.y)).toBeLessThan(2);
  });

  test("on a 390px phone the row scrolls inside itself, never the page", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/discovery");
    await expect(page.getByTestId("off-beaten-path")).toBeVisible({
      timeout: 30_000,
    });
    const over = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    expect(over).toBeLessThanOrEqual(0);
  });
});
