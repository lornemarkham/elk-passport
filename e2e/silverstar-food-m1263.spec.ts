import { expect, test } from "@playwright/test";

/**
 * **M1263: SilverStar, Food & Drink, 2 km.** Atlas (production, 2026-11-29)
 * holds ten places to eat and drink in the village and two gingerbread
 * events; production offered the two events and two restaurants. Needs the
 * village stand-in (`node scripts/silverstar/village-mock.mjs 3125`) and
 * `E2E_VILLAGE=1`, as `silverstar-village.spec.ts`.
 */
test.skip(!process.env.E2E_VILLAGE, "needs the village stand-in");

test("Food & Drink at SilverStar lists its restaurants, pubs and cafés beside the events", async ({
  page,
}) => {
  await page.goto("/christmas?at=silverstar&km=2&theme=food");
  const cards = page.getByTestId("dining-card");
  await expect(cards.first()).toBeVisible();
  await expect(cards).toHaveCount(10); // all of them, inside the row of 12
  for (const name of [
    "Long Johns Pub",
    "The Red Antler",
    "Black Pine Social",
    "La Stella",
    "Pizza Gratta",
  ])
    await expect(
      page.getByTestId("dining-title").filter({ hasText: name }),
    ).toBeVisible();
  // The festive events are still there, and the venues come first.
  await expect(page.getByTestId("find-card").first()).toBeVisible();
  const dining = await cards.first().boundingBox();
  const find = await page.getByTestId("find-card").first().boundingBox();
  expect(dining!.y).toBeLessThan(find!.y);
});
