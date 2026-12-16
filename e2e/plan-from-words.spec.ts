import { expect, test, type Page } from "@playwright/test";

/**
 * **A sentence plans a day** (M1983): the mountain ask box hands a sentence
 * that asks for a day to the shared planner, instead of opening the one
 * category a keyword matched. Same stand-in as `silverstar-front.spec.ts`:
 * `node scripts/silverstar/village-mock.mjs 3125`, the app with
 * `ATLAS_API_URL=http://127.0.0.1:3125 SILVERSTAR_TODAY=2026-12-01`, and
 * `E2E_VILLAGE=1`. No model is configured, so the rules plan — the floor
 * production stands on until a key is set.
 */
test.skip(!process.env.E2E_VILLAGE, "needs the village stand-in");

const FAMILY =
  "We're a family of four with two kids aged 6 and 10. Nobody skis. We have $200 to spend on Saturday, including lunch. What should we do?";

let client = 0;
const ask = async (page: Page, said: string) => {
  // Each test is its own client for the planner's per-client limit.
  await page.setExtraHTTPHeaders({ "x-forwarded-for": `10.9.0.${++client}` });
  await page.goto("/snow/silverstar");
  const input = page.getByTestId("ask-input");
  await expect(input).toBeVisible({ timeout: 30_000 });
  await input.fill(said);
  await page.getByTestId("ask-go").click();
  const plan = page.getByTestId("plan-conversation");
  await expect(plan.getByTestId("plan-stops")).toBeVisible({ timeout: 30_000 });
  return plan;
};

test("the family's sentence plans their Saturday instead of opening lunch", async ({
  page,
}) => {
  const plan = await ask(page, FAMILY);
  const heard = plan.getByTestId("plan-heard");
  await expect(heard).toContainText("Saturday, Dec 5");
  await expect(heard).toContainText("kids 6 & 10");
  await expect(heard).toContainText("$200");
  await expect(heard).toContainText("No skiing");
  // The page moved to the day the words named.
  await expect(page).toHaveURL(/date=2026-12-05/);
  const stops = plan.getByTestId("plan-stop");
  expect(await stops.count()).toBeGreaterThan(0);
  await expect(
    plan.locator('[data-testid="plan-stop"][data-slot="lunch"]'),
  ).toHaveCount(1);
  await expect(plan.getByTestId("plan-meter")).toContainText(/rules/i);
  // Every stop links to its own Atlas record.
  for (const id of await stops.evaluateAll((els) =>
    els.map((e) => e.getAttribute("data-id")),
  ))
    expect(id).toMatch(/^[0-9a-zA-Z_-]{4,64}$/);
});

test("a refinement keeps what was said and changes only what it says", async ({
  page,
}) => {
  const plan = await ask(page, FAMILY);
  await plan.getByTestId("plan-input").fill("keep us indoors after lunch");
  await plan.getByTestId("plan-send").click();
  const heard = plan.getByTestId("plan-heard");
  await expect(heard).toContainText("Indoors after lunch", { timeout: 30_000 });
  await expect(heard).toContainText("kids 6 & 10");
  await expect(heard).toContainText("Saturday, Dec 5");
});

test("the whole day goes into My day, on the planned date", async ({
  page,
}) => {
  const plan = await ask(page, FAMILY);
  const count = await plan.getByTestId("plan-stop").count();
  await plan.getByTestId("plan-add-all").click();
  const dock = page.getByTestId("dock-count");
  await expect(dock).toContainText("Sat, Dec 5");
  await expect(dock).toContainText(`${count} stop`);
});

test("turning a stop down re-plans without it", async ({ page }) => {
  const plan = await ask(page, FAMILY);
  const first = plan.getByTestId("plan-stop").first();
  const gone = await first.getAttribute("data-id");
  await first.getByTestId("plan-refuse").click();
  await expect(
    plan.locator(`[data-testid="plan-stop"][data-id="${gone}"]`),
  ).toHaveCount(0, {
    timeout: 30_000,
  });
});

test("a category word still opens its category, instantly and without the planner", async ({
  page,
}) => {
  await page.goto("/snow/silverstar");
  const input = page.getByTestId("ask-input");
  await expect(input).toBeVisible({ timeout: 30_000 });
  await input.fill("lunch");
  await page.getByTestId("ask-go").click();
  await expect(page).toHaveURL(/view=lunch/);
  await expect(page.getByTestId("plan-conversation")).toHaveCount(0);
});
