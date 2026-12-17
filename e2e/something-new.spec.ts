import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";

/**
 * **Something new (M2014).** The ideas, the five boards, a slot, a calendar
 * file and a shared link — none of which needs Atlas. The Atlas half (a real
 * club or class beside an idea) runs only when a stand-in is serving
 * (`E2E_ATLAS=1`), the same rule as every Atlas-backed spec.
 */
test.describe("Something new", () => {
  test("shows ideas, filters them, and is not wider than a phone", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/new");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "never thought",
    );
    const count = await page.getByTestId("idea").count();
    expect(count).toBeGreaterThanOrEqual(30);
    for (const t of [
      "Amateur radio",
      "Welding",
      "Sausage making",
      "Avalanche education",
      "Hunting education",
    ])
      await expect(page.getByRole("heading", { name: t })).toBeAttached();

    await page.getByRole("button", { name: "Outdoor skills" }).click();
    expect(await page.getByTestId("idea").count()).toBeLessThan(count);
    await page.getByRole("button", { name: "Everything" }).click();
    await page.getByRole("button", { name: "With kids" }).click();
    await expect(page.locator("#adventures-with-kids")).toBeVisible();
    await page.getByRole("button", { name: "Anyone" }).click();
    await page.getByPlaceholder(/Search/).fill("welding");
    await expect(page.getByTestId("count")).toHaveText("1 idea");

    const wide = await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    );
    expect(wide).toBe(false);
  });

  test("builds boards, plans a slot, exports a calendar file, and shares a link", async ({
    page,
    context,
  }) => {
    await page.goto("/new");
    await page.getByTestId("save-welding").click();
    await page
      .getByRole("menuitemcheckbox", { name: "Things I want to learn" })
      .click();
    await page
      .getByRole("menuitemcheckbox", { name: "Things I never considered" })
      .click();
    await expect(page.getByTestId("save-welding")).toContainText("On 2 boards");

    await page.goto("/new/boards");
    const learn = page.getByRole("region", { name: "Things I want to learn" });
    await expect(learn.getByText("Welding")).toBeVisible();
    await expect(learn.getByTestId("ell-note")).toContainText(
      "isn’t connected yet",
    );

    await learn.getByRole("button", { name: "Pick a time" }).click();
    await learn.getByLabel("Day").fill("2027-01-09");
    await learn.getByLabel("Start").fill("18:30");
    await learn.getByRole("button", { name: "Save", exact: true }).click();
    await expect(learn.getByTestId("slot")).toContainText(
      "2027-01-09 at 18:30",
    );

    // Persisted on the device, survives a reload.
    await page.reload();
    await expect(
      page
        .getByRole("region", { name: "Things I want to learn" })
        .getByTestId("slot"),
    ).toBeVisible();

    // A calendar file, in any calendar's language.
    const download = page.waitForEvent("download");
    await page.getByTestId("ics").click();
    const file = await (await download).path();
    const ics = readFileSync(file, "utf8");
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("SUMMARY:Try: Welding");
    expect(ics).toContain("DTSTART:20270109T183000");

    // Share: the link carries the boards, not the diary.
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.evaluate(() => {
      Object.defineProperty(navigator, "share", {
        value: undefined,
        configurable: true,
      });
    });
    await page.getByRole("button", { name: "Share my boards" }).click();
    const link = await page.evaluate(() => navigator.clipboard.readText());
    expect(link).toContain("/new/boards?b=");
    const fresh = await context.newPage();
    await fresh.goto(link);
    await expect(fresh.getByText("A friend's boards")).toBeVisible();
    await expect(
      fresh.getByRole("link", { name: "Welding" }).first(),
    ).toBeVisible();
    await expect(fresh.getByTestId("slot")).toHaveCount(0);
    await expect(
      fresh.getByRole("button", { name: "Copy to my boards" }),
    ).toBeVisible();
  });

  test("a bad share link is an empty board, not an error", async ({ page }) => {
    const res = await page.goto("/new/boards?b=%25%25not-a-board");
    expect(res?.status()).toBe(200);
    await expect(
      page.getByText("That link had nothing we could read"),
    ).toBeVisible();
  });

  test("an idea can become a day in Go Have a Day", async ({ page }) => {
    await page.goto("/new");
    const href = await page
      .locator("#welding")
      .getByRole("link", { name: /Make it a day/ })
      .getAttribute("href");
    expect(href).toBe(
      `/go?say=${encodeURIComponent("I want to take a welding class")}`,
    );
    const res = await page.goto(href!);
    expect(res?.status()).toBe(200);
  });

  test("with Atlas, a real record carries the word it matched", async ({
    page,
  }) => {
    test.skip(!process.env.E2E_ATLAS, "needs an Atlas stand-in");
    await page.goto("/new");
    const pottery = page.locator("#pottery");
    await expect(pottery.getByText("Real ones, from Atlas")).toBeVisible();
    await expect(
      pottery.locator("a[href^='/passport/']").first(),
    ).toBeVisible();
    await expect(
      pottery.getByText(/Atlas’s (name|type|description) says/).first(),
    ).toBeVisible();
  });
});
