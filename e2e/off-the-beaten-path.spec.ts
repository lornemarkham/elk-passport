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

  test("one featured experience is laid out wide under its own heading", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/snow/silverstar");
    const section = page.getByTestId("silverstar-otbp");
    await expect(
      section.getByRole("heading", { name: "Off the beaten path" }),
    ).toBeVisible();
    const box = await section.boundingBox();
    const card = await section.getByTestId("otbp-card").boundingBox();
    // The card fills its section instead of sitting in one column of three.
    expect(card!.width).toBeGreaterThanOrEqual(box!.width * 0.95);
  });
});
