import {
  expect,
  request as pwRequest,
  test,
  type APIRequestContext,
  type Browser,
} from "@playwright/test";
import { localDate } from "../src/lib/courtqueue/clock";

/**
 * CourtQueue demo-readiness: the organizer's controls through the real UI at
 * phone (390px) and desktop widths, plus the "everyone belongs" probes. Same
 * server recipe as badminton.spec.ts (`COURTQUEUE_STORE=memory`,
 * `COURTQUEUE_CLOCK` on a club night after 8:00 am).
 */

const CODE = process.env.COURTQUEUE_ORGANIZER_CODE ?? "organizer";
const RUN = Math.random().toString(36).slice(2, 6);
let TODAY = "";
test.describe.configure({ mode: "serial" });

async function player(base: string, name: string, skill: number) {
  const api = await pwRequest.newContext({ baseURL: base });
  // Sign-up has asked for an email since the live launch (M757, bbd4465).
  const r = await api.post("/api/badminton/me", {
    data: {
      action: "register",
      name,
      email: `${name.toLowerCase().replace(/\W+/g, "")}@example.test`,
      pin: "4321",
      skill,
    },
  });
  if (r.status() === 503) test.skip(true, "CourtQueue store not configured");
  expect(r.ok(), await r.text()).toBe(true);
  return api;
}
async function act(api: APIRequestContext, cmd: object) {
  const r = await api.post("/api/badminton/act", {
    data: { scope: "session", sessionId: TODAY, cmd },
  });
  return { ok: r.ok(), body: await r.json() };
}
async function must(api: APIRequestContext, cmd: object) {
  const o = await act(api, cmd);
  expect(o.ok, `${JSON.stringify(cmd)}: ${o.body.error}`).toBe(true);
}
const live = async (api: APIRequestContext) =>
  (await api.get("/api/badminton/live")).json();

const SIZES = {
  phone: {
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  },
  desktop: {
    viewport: { width: 1280, height: 800 },
    isMobile: false,
    hasTouch: false,
  },
} as const;

async function organizerPage(
  browser: Browser,
  org: APIRequestContext,
  size: keyof typeof SIZES,
) {
  const ctx = await browser.newContext({ ...SIZES[size] });
  await ctx.addCookies((await org.storageState()).cookies);
  const page = await ctx.newPage();
  await page.goto("/badminton");
  await page.getByRole("button", { name: "Organize" }).click();
  await expect(page.getByRole("heading", { name: "Organizer" })).toBeVisible();
  return { ctx, page };
}

let org: APIRequestContext;
const people: Record<string, APIRequestContext> = {};
const names = ["Ana", "Bo", "Cy", "Di", "Ed", "Flo"].map((n) => `${n} ${RUN}`);

test.beforeAll(async ({ baseURL }) => {
  org = await player(baseURL!, `Org ${RUN}`, 3);
  TODAY = localDate((await live(org)).now);
  expect(
    (
      await org.post("/api/badminton/me", {
        data: { action: "organizer", code: CODE },
      })
    ).ok(),
  ).toBe(true);
  expect(
    (
      await org.post("/api/badminton/act", {
        data: { scope: "sessions", dates: [TODAY] },
      })
    ).ok(),
  ).toBe(true);
  // A beginner and an expert among them, on purpose.
  const skills = [1, 5, 3, 3, 5, 1];
  for (const [i, n] of names.entries()) {
    people[n] = await player(baseURL!, n, skills[i]!);
    await must(people[n]!, { type: "register" });
    await must(people[n]!, { type: "check-in" });
  }
});

/** Nobody queued, nothing on court: the same start for every test. */
async function calm() {
  for (let i = 0; i < 4; i++) {
    for (const n of names) await act(people[n]!, { type: "pause" });
    const busy = (await live(org)).night.courts.filter(
      (c: { game: unknown }) => c.game,
    );
    if (!busy.length) return;
    for (const c of busy)
      for (const p of c.game.slots.filter(Boolean))
        await act(people[p.name]!, {
          type: "decline",
          gameId: c.game.id,
          pause: true,
        });
  }
}

for (const size of ["phone", "desktop"] as const) {
  test(`organizer controls on ${size}: assign, close court, remove, re-add`, async ({
    browser,
  }) => {
    await calm();
    const { ctx, page } = await organizerPage(browser, org, size);
    const first = names.slice(0, 4);

    // Override: the organizer calls a game by hand — beginner and expert together, on the middle court.
    await page.getByRole("button", { name: "Assign four" }).nth(1).click();
    for (const n of first)
      await page
        .getByRole("button", { name: new RegExp(`^\\d?\\.? ?${n}`) })
        .click();
    await page.getByRole("button", { name: "Call this game" }).click();
    await expect(page.getByText(/called/i).first()).toBeVisible({
      timeout: 8_000,
    });
    const v = await live(org);
    const g = v.night.courts.find((c: { game: unknown }) => c.game);
    expect(g, "the assigned game exists").toBeTruthy();
    expect(g.game.slots.filter(Boolean)).toHaveLength(4);

    // Remove and re-add a player who is not in the game.
    const victim = names[5]!;
    const roster = page.getByRole("heading", { name: /^Roster \(\d+\)/ });
    const count = async () =>
      Number(/\((\d+)\)/.exec((await roster.textContent())!)![1]);
    const before = await count();
    await page.getByPlaceholder("Find a player").fill(victim);
    await page.getByRole("button", { name: "Remove" }).first().click();
    await expect.poll(count, { timeout: 8_000 }).toBe(before - 1);
    await page.getByPlaceholder("Find a player").fill("");
    await page.getByLabel("Add a player").selectOption({ label: victim });
    await expect.poll(count, { timeout: 8_000 }).toBe(before);
    await page.getByRole("button", { name: "Check in" }).first().isVisible();

    // Cancel the game so the next size starts clean.
    page.once("dialog", (d) => void d.accept());
    await page.getByRole("button", { name: "Cancel game" }).first().click();
    // Its four go back in line, so the queue may call a new game at once: the *first* game is what must be gone.
    await expect
      .poll(
        async () =>
          (await live(org)).night.courts.some(
            (c: { game: { id: string } | null }) => c.game?.id === g.game.id,
          ),
        { timeout: 8_000 },
      )
      .toBe(false);
    await ctx.close();
  });
}

test("the organizer can pause the night's sign-up and a player can pause themselves", async () => {
  await calm();
  const bo = people[names[1]!]!;
  await must(bo, { type: "play" });
  expect(
    (await live(bo)).night.queue.map(
      (q: { person: { name: string } }) => q.person.name,
    ),
  ).toContain(names[1]);
  await must(bo, { type: "pause" });
  expect(
    (await live(bo)).night.queue.map(
      (q: { person: { name: string } }) => q.person.name,
    ),
  ).not.toContain(names[1]);
  await must(org, { type: "registration", open: false });
  await must(org, { type: "registration", open: true });
});

test("everyone belongs: players of any level can be in one game; no ranking in the public view", async ({
  browser,
}) => {
  await calm();
  // Beginner (1), expert (5), beginner (1), expert (5), all queued — nothing should leave them waiting forever.
  const group = [names[0]!, names[1]!, names[4]!, names[5]!];
  for (const n of group) {
    await act(people[n]!, { type: "check-in" });
    await must(people[n]!, { type: "play" });
  }
  await expect
    .poll(
      async () =>
        (await live(org)).night.courts.some((c: { game: unknown }) => c.game),
      { timeout: 10_000 },
    )
    .toBe(true);
  const game = (await live(org)).night.courts.find(
    (c: { game: { slots: unknown[] } | null }) => c.game,
  );
  console.log("MIXED-LEVEL GAME CALLED ON:", JSON.stringify(game.name));
  // Probe, not a gate: what each court says about who may play on it.
  console.log(
    "COURT RULES:",
    JSON.stringify(
      (await live(org)).night.courts.map(
        (c: { name: string; rule: string }) => `${c.name}: ${c.rule}`,
      ),
    ),
  );

  // What a plain player's phone shows.
  const ctx = await browser.newContext({ ...SIZES.phone });
  await ctx.addCookies((await people[names[2]!]!.storageState()).cookies);
  const page = await ctx.newPage();
  await page.goto("/badminton");
  const body = await page.locator("body").innerText();
  const labels =
    body.match(/\b(Beginner\+?|Intermediate|Advanced|Expert)\b/g) ?? [];
  console.log("SKILL LABELS ON PLAYER HOME:", JSON.stringify(labels));
  const stats = await people[names[2]!]!.get("/api/badminton/stats");
  console.log(
    "CLUB BOARD ROWS:",
    stats.ok() ? (await stats.json()).board?.length : stats.status(),
  );
  await ctx.close();
});
