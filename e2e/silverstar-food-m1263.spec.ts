import { expect, test } from "@playwright/test";

/**
 * **M1263: SilverStar, Food & Drink, 2 km.** Atlas (production, 2026-11-29)
 * holds ten places to eat and drink in the village and two gingerbread
 * events; production offered the two events and two restaurants. Needs the
 * village stand-in (`node scripts/silverstar/village-mock.mjs 3125`) and
 * `E2E_VILLAGE=1`, as `silverstar-village.spec.ts`.
 *
 * **On the fixture's own day, not today's** (M1898). `/christmas` reads the
 * real clock, and the fixture's gingerbread nights are dated December 2026:
 * once they had passed, the finder had no festive event left and this failed
 * on a page that was right. The festive half now runs only against a server
 * started on the fixture's calendar, with the browser on the same day:
 *
 *   FAKE_NOW=2026-12-01T12:00:00-07:00 \
 *   NODE_OPTIONS="--import $PWD/e2e/support/fake-clock.mjs" \
 *   ATLAS_API_URL=http://127.0.0.1:3125 npx next start -p 3122
 *   E2E_VILLAGE=1 E2E_CLOCK=2026-12-01T12:00:00-07:00 E2E_PORT=3122 \
 *     npx playwright test e2e/silverstar-food-m1263.spec.ts
 *
 * Without `E2E_CLOCK` the spec is skipped rather than read against whatever
 * day it happens to be.
 */
test.skip(!process.env.E2E_VILLAGE, "needs the village stand-in");
const CLOCK = process.env.E2E_CLOCK;
test.skip(
  !CLOCK || Number.isNaN(Date.parse(CLOCK)),
  "needs a server on the fixture's day (FAKE_NOW) and E2E_CLOCK to match",
);

test("Food & Drink at SilverStar lists its restaurants, pubs and cafés beside the events", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date(CLOCK!));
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
  // The festive events are still there, and inside the finder the venues come
  // first. The "Coming up" rows above the finder are dated by the real clock
  // (M1178: the next two weeks), so a gingerbread night can sit up there in
  // the fortnight before it; that row is not the finder's order (M1440).
  const finds = page.getByTestId("finder").getByTestId("find-card");
  await expect(finds.first()).toBeVisible();
  const dining = await cards.first().boundingBox();
  const find = await finds.first().boundingBox();
  expect(dining!.y).toBeLessThan(find!.y);
});
