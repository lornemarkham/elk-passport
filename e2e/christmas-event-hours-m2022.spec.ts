import { expect, test } from "@playwright/test";

/**
 * **An event page's headline says the hours its facts state** (customer QA
 * M2022, QA-73d5caed67b2c649). "Unlock the Mystery "Pop Up" Holiday Event"
 * read "Fri, Dec 4 – Thu, Dec 31 · Times not listed" at the top while its
 * facts said "Hours: Doors open at 6:45pm, Curtain Call 9:00pm". The
 * headline now quotes those hours.
 *
 * Runs against an Atlas stand-in serving the production record of
 * 2026-12-17, unchanged in substance:
 *
 *   node scripts/critic/atlas-mock.mjs e2e/fixtures/christmas-events/m2022-stated-hours.json 3146 &
 *   ATLAS_API_URL=http://127.0.0.1:3146 … next start -p 3131
 *   E2E_CHRISTMAS_STATED_HOURS=1 E2E_PORT=3131 npx playwright test e2e/christmas-event-hours-m2022.spec.ts
 *
 * The run ends on December 31; after that the page reads it as past.
 */
test.skip(
  process.env.E2E_CHRISTMAS_STATED_HOURS !== "1",
  "needs the M2022 Atlas stand-in (see the header)",
);

const today = new Date(Date.now() - 7 * 3_600_000).toISOString().slice(0, 10);

test("the headline quotes the stated hours, not 'Times not listed'", async ({
  page,
}) => {
  test.skip(today > "2026-12-31", "the run has ended");
  await page.goto("/christmas/event/e01deb58-7edf-4b13-91f0-38e9209aee99");
  const when = page.getByTestId("event-when");
  await expect(when).toContainText("Doors open at 6:45pm");
  await expect(when).not.toContainText(/not listed/i);
  // The facts below still say the same hours.
  await expect(page.getByText(/Hours:\s*Doors open at 6:45pm/)).toBeVisible();
});
