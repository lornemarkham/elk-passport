import { expect, test } from "@playwright/test";

/**
 * **Sesh Wars, the whole mountain, on a phone.** A one-phone crew day (no
 * account, no database): enter from the mountain page, play photos, bingo,
 * trivia, exploring and vertical, vote as another crew member, read the
 * table and the recap, and keep working with no signal.
 */
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFElEQVQIW2P8z8Dwn4EIwDiqkL4KAD7sBP2GkoZ4AAAAAElFTkSuQmCC",
  "base64",
);

test("a family crew plays the whole mountain, even offline", async ({
  page,
  context,
}) => {
  // The door on a mountain's own page.
  await page.goto("/snow/silverstar?view=crew");
  const door = page.getByTestId("door-sesh-crew");
  await expect(door).toBeVisible({ timeout: 30_000 });
  await expect(door).toHaveAttribute(
    "href",
    /\/snow\/new\?mountain=silverstar&sesh=1/,
  );
  await door.click();

  await page.getByLabel("Name the day").fill("Family Sesh");
  await page.getByLabel("Your name").fill("Ana");
  await page.getByRole("button", { name: "Create the day" }).click();
  // Lands on the Sesh Wars tab.
  await expect(page.getByRole("tab", { name: "Sesh Wars" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(page.getByTestId("crew-sesh")).toBeVisible();
  await expect(page.getByTestId("speed-rule")).toContainText("never times");

  // Add a non-skier to the crew.
  await page.getByRole("tab", { name: "Crew" }).click();
  await page.getByLabel("Their name").fill("Nan");
  await page.getByRole("button", { name: "Après & the lodge only" }).click();
  await page.getByRole("button", { name: "Add to the crew" }).click();
  await expect(page.getByTestId("crew-list")).toContainText("Nan");

  // A mountain photo, as Ana.
  await page.getByRole("tab", { name: "Sesh Wars" }).click();
  await page.getByTestId("mode-photo").click();
  await page.getByLabel("Caption").fill("Frost on everything");
  await page.getByTestId("sesh-file").setInputFiles({
    name: "p.png",
    mimeType: "image/png",
    buffer: PNG,
  });
  await expect(page.getByTestId("panel-photo")).toContainText(
    "Frost on everything",
  );
  // You can't vote for your own.
  await expect(page.locator('[data-testid^="vote-"]')).toHaveCount(0);

  // Safety: a speed caption is turned away, in words.
  await page.getByLabel("Caption").fill("fastest run of the day");
  await page.getByTestId("sesh-file").setInputFiles({
    name: "p.png",
    mimeType: "image/png",
    buffer: PNG,
  });
  await expect(page.getByTestId("sesh-note")).toContainText(
    "never times or ranks speed",
  );

  // Switch to Nan, post, then Ana votes.
  await page
    .getByLabel("Who is using this phone")
    .selectOption({ label: "Nan" });
  await page.getByTestId("mode-photo").click(); // closes
  await page.getByTestId("mode-photo").click(); // reopens
  await page.getByLabel("Caption").fill("Snowy lodge window");
  await page.getByTestId("sesh-file").setInputFiles({
    name: "q.png",
    mimeType: "image/png",
    buffer: PNG,
  });
  await expect(page.getByTestId("panel-photo")).toContainText(
    "Snowy lodge window",
  );
  await page
    .getByLabel("Who is using this phone")
    .selectOption({ label: "Ana" });
  await page.getByTestId("mode-photo").click();
  await page.getByTestId("mode-photo").click();
  const nanEntry = page.locator('[data-testid^="entry-"]').filter({
    hasText: "Snowy lodge window",
  });
  await nanEntry.getByRole("button", { name: "Pick this one" }).click();
  await expect(nanEntry).toContainText("1 vote");
  await expect(nanEntry).toContainText("🏆");

  // Bingo, offline: the phone keeps working with no signal.
  await context.setOffline(true);
  await page.getByTestId("mode-bingo").click();
  await page.getByTestId("bingo-0").click();
  await page.getByTestId("bingo-1").click();
  await expect(page.getByTestId("bingo-score")).toContainText("2 squares");

  // Trivia: the first question, right or wrong, scores.
  await page.getByTestId("mode-trivia").click();
  await page.getByTestId("trivia-0").getByRole("button").first().click();
  await expect(page.getByTestId("trivia-0")).toContainText(/\./);
  await context.setOffline(false);

  // Vertical is capped.
  await page.getByTestId("mode-vertical").click();
  await page.getByLabel("Vertical in metres").fill("9000");
  await page.getByRole("button", { name: "Update" }).click();
  await expect(page.getByTestId("problem")).toContainText(
    "Nothing above 3000 m scores",
  );
  await page.getByLabel("Vertical in metres").fill("1500");
  await page.getByRole("button", { name: "Update" }).click();
  await expect(page.getByTestId("panel-vertical")).toContainText("1500 m");

  // Table and recap.
  const table = page.getByTestId("sesh-table");
  await expect(table).toContainText("Ana");
  await expect(table).toContainText("Nan");
  await expect(page.getByTestId("sesh-recap")).toContainText("Sesh Wars recap");
  await page.reload();
  await expect(page.getByTestId("sesh-table")).toContainText("pts");
  await page.getByRole("tab", { name: "Memories" }).click();
  await expect(page.getByTestId("sesh-recap")).toBeVisible();
  await expect(page.getByTestId("sesh-recap-winners")).toContainText("Nan");
});

test("the Sesh Wars landing points the whole mountain to a crew sesh", async ({
  page,
}) => {
  await page.goto("/snow/sesh-wars");
  await expect(page.getByTestId("whole-mountain-door")).toBeVisible();
  await page.getByRole("link", { name: "Start a crew sesh" }).click();
  await expect(page).toHaveURL(/\/snow\/new\?sesh=1/, { timeout: 30_000 });
});
