// @vitest-environment node
import fs from "node:fs";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { inviteLink, joinDay, loadDay, photoOf, startDay, act } from "./shared";
import { seshStandings } from "@/domain/snow/sesh/crew";

/**
 * **Sesh Wars, the whole mountain, against a real database** (M2266): real
 * GoTrue accounts, real PostgREST, real Postgres with
 * `20261224000000_passport_snow_sesh.sql` applied twice. Everything the pure
 * rules refuse, Postgres refuses too, because a hand-made call skips the app.
 *
 *   node docs/product/snow/verification/stack.mjs start
 *   SNOW_STACK_ENV=~/passport/scratch/snow-stack/env \
 *     npx vitest run src/app/snow/_server/seshCrew.stack.test.ts
 */
const ENV_FILE = process.env.SNOW_STACK_ENV?.replace(
  /^~/,
  process.env.HOME ?? "",
);
const env: Record<string, string> = ENV_FILE
  ? Object.fromEntries(
      fs
        .readFileSync(ENV_FILE, "utf8")
        .split("\n")
        .filter((l) => l.includes("="))
        .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]),
    )
  : {};

const client = (): SupabaseClient =>
  createClient(
    env.NEXT_PUBLIC_SUPABASE_URL!,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: { persistSession: false, autoRefreshToken: false },
    },
  );

async function signUp(name: string) {
  const db = client();
  const { data, error } = await db.auth.signUp({
    email: `${name}-${Date.now()}@example.test`,
    password: "correct horse battery",
  });
  if (error || !data.user) throw error ?? new Error("no user");
  return { id: data.user.id, db };
}

const NOW = "2026-12-23T18:00:00.000Z";
const D = "2026-12-23";
const SRC = "data:image/jpeg;base64,/9j/4AAQ";
// Entry ids are global primary keys: a fresh prefix per run.
const RUN = Date.now().toString(16).padStart(8, "0").slice(-8);
const uid = (n: number) =>
  `${RUN}-0000-4000-8000-${String(n).padStart(12, "0")}`;
const rider = {
  discipline: "ski",
  ability: "beginner",
  ownGear: true,
} as const;

const photoEntry = (n: number, personId: string, challengeId = "photo:view") =>
  ({
    type: "seshEntry",
    entry: {
      id: uid(n),
      mode: "photo",
      challengeId,
      personId,
      d: D,
      kind: "photo",
    },
    photo: { src: SRC },
  }) as const;

describe.skipIf(!ENV_FILE)("the crew sesh (real stack)", () => {
  it("is one shared sesh: enter, vote, win, replace, remove, leave, privately", async () => {
    const ann = await signUp("ann");
    const ben = await signUp("ben");
    const mal = await signUp("mal");
    const id = await startDay(ann.db, { title: "Sesh", name: "Ann", ...rider });
    const token = await inviteLink(ann.db, id, ann.id);
    expect(
      await joinDay(ben.db, ben.id, token, { name: "Ben", ...rider }),
    ).toBe(id);

    let a = await loadDay(ann.db, id, ann.id);
    let b = await loadDay(ben.db, id, ben.id);
    expect(a.seshReady).toBe(true);

    // ---- entries, as yourself
    expect((await act(ann.db, id, ann.id, photoEntry(1, a.me), NOW)).ok).toBe(
      true,
    );
    const forged = await act(ben.db, id, ben.id, photoEntry(2, a.me), NOW);
    expect(forged).toMatchObject({ ok: false });
    expect((await act(ben.db, id, ben.id, photoEntry(2, b.me), NOW)).ok).toBe(
      true,
    );
    // A retried entry (signal came back after the phone had already sent it).
    expect((await act(ben.db, id, ben.id, photoEntry(2, b.me), NOW)).ok).toBe(
      true,
    );

    a = await loadDay(ann.db, id, ann.id);
    expect(a.day.seshEntries).toHaveLength(2);
    // The picture is served to members only, from its own row.
    expect(await photoOf(ben.db, id, uid(1))).toBe(SRC);
    await expect(photoOf(mal.db, id, uid(1))).rejects.toThrow();

    // ---- votes: not your own; one pick per group per day
    expect(
      await act(
        ann.db,
        id,
        ann.id,
        { type: "seshVote", entryId: uid(1), personId: a.me, on: true },
        NOW,
      ),
    ).toMatchObject({ ok: false });
    expect(
      (
        await act(
          ann.db,
          id,
          ann.id,
          { type: "seshVote", entryId: uid(2), personId: a.me, on: true },
          NOW,
        )
      ).ok,
    ).toBe(true);
    a = await loadDay(ann.db, id, ann.id);
    expect(a.day.seshBallots).toEqual([{ entryId: uid(2), personId: a.me }]);
    const table = seshStandings(a.day, D);
    expect(table[0]!.person.name).toBe("Ben");
    expect(table[0]!.points).toBe(5 + 1 + 10);

    // ---- Postgres has the last word, for a hand-made call
    const direct = await ben.db.from("passport_snow_sesh_entries").insert({
      id: uid(50),
      adventure_id: id,
      mode: "vertical",
      challenge_id: "vertical:day",
      d: D,
      kind: "count",
      n: 3001,
    });
    expect(direct.error).not.toBeNull();
    const svg = await ben.db.from("passport_snow_sesh_entries").insert({
      id: uid(51),
      adventure_id: id,
      mode: "photo",
      challenge_id: "photo:view",
      d: D,
      kind: "photo",
      photo: "data:image/svg+xml;base64,AAAA",
    });
    expect(svg.error).not.toBeNull();
    const impersonate = await ben.db.from("passport_snow_sesh_entries").insert({
      id: uid(52),
      adventure_id: id,
      user_id: ann.id,
      mode: "apres",
      challenge_id: "apres:story",
      d: D,
      kind: "text",
      body: "as Ann",
    });
    expect(impersonate.error).not.toBeNull();
    // A vote for your own entry, and a second vote in the same group.
    const own = await ben.db
      .from("passport_snow_sesh_ballots")
      .insert({ entry_id: uid(2), adventure_id: id });
    expect(own.error).not.toBeNull();
    const extra = await ben.db.from("passport_snow_sesh_entries").insert({
      id: uid(3),
      adventure_id: id,
      mode: "photo",
      challenge_id: "photo:frost",
      d: D,
      kind: "photo",
      photo: SRC,
    });
    expect(extra.error).toBeNull();
    const second = await ann.db
      .from("passport_snow_sesh_ballots")
      .insert({ entry_id: uid(3), adventure_id: id });
    expect(second.error).not.toBeNull();

    // ---- a stranger reads and writes nothing
    const peek = await mal.db.from("passport_snow_sesh_entries").select("id");
    expect(peek.data ?? []).toEqual([]);
    const sneak = await mal.db.from("passport_snow_sesh_entries").insert({
      id: uid(60),
      adventure_id: id,
      mode: "apres",
      challenge_id: "apres:story",
      d: D,
      kind: "text",
      body: "hi",
    });
    expect(sneak.error).not.toBeNull();
    await expect(loadDay(mal.db, id, mal.id)).rejects.toThrow();

    // ---- replacing an answer drops its votes; the host may remove anything
    b = await loadDay(ben.db, id, ben.id);
    expect(
      (await act(ben.db, id, ben.id, { ...photoEntry(4, b.me) }, NOW)).ok,
    ).toBe(true);
    a = await loadDay(ann.db, id, ann.id);
    expect(a.day.seshEntries!.map((e) => e.id)).not.toContain(uid(2));
    expect(a.day.seshBallots).toEqual([]);
    expect(
      await act(ben.db, id, ben.id, { type: "seshRemove", id: uid(1) }, NOW),
    ).toMatchObject({ ok: false });
    expect(
      (await act(ann.db, id, ann.id, { type: "seshRemove", id: uid(4) }, NOW))
        .ok,
    ).toBe(true);

    // ---- leaving takes your entries with you
    b = await loadDay(ben.db, id, ben.id);
    const left = await act(
      ben.db,
      id,
      ben.id,
      { type: "removePerson", id: b.me },
      NOW,
    );
    expect(left.ok).toBe(true);
    a = await loadDay(ann.db, id, ann.id);
    expect(a.day.seshEntries!.every((e) => e.personId === a.me)).toBe(true);
  }, 60_000);
});

/**
 * Before the migration is applied (rehearsed with SESH_CREW_NO_MIGRATION=1 on
 * the stack): a shared day still loads and plays, and a sesh entry says so in
 * words instead of failing.
 */
describe.skipIf(!ENV_FILE || !process.env.SESH_CREW_NO_MIGRATION)(
  "the crew sesh before its migration (real stack)",
  () => {
    it("loads, says shared scoring is warming up, and keeps the rest working", async () => {
      const ann = await signUp("ann");
      const id = await startDay(ann.db, {
        title: "Early",
        name: "Ann",
        ...rider,
      });
      const v = await loadDay(ann.db, id, ann.id);
      expect(v.seshReady).toBe(false);
      expect(v.day.seshEntries).toEqual([]);
      const out = await act(ann.db, id, ann.id, photoEntry(1, v.me), NOW);
      expect(out).toMatchObject({ ok: false });
      expect(JSON.stringify(out)).toContain("warming up");
      const chat = await act(
        ann.db,
        id,
        ann.id,
        { type: "say", id: "x", by: v.me, text: "still works" },
        NOW,
      );
      expect(chat.ok).toBe(true);
    });
  },
);
