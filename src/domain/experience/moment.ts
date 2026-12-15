/**
 * **The moment: the clock decides what leads** (M1891, shared M1898).
 *
 * An Experience's front page should not say the same thing at seven in the
 * morning and at nine at night. Each one keeps a small table of its own — the
 * minute a part of the day ends, and what that part is called — and this reads
 * it. It is a reading of the clock only: it never claims anything is open, on
 * or running. What a part of the day *leads with* is the Experience's to say.
 *
 * A table is `[untilMinute, name]` rows in order; a minute past the last row
 * wraps to `late` (the small hours belong to the night before).
 */
export type MomentTable<T extends string> = readonly (readonly [
  until: number,
  name: T,
])[];

export function momentFrom<T extends string>(
  table: MomentTable<T>,
  late: T,
  min: number,
): T {
  for (const [until, name] of table) if (min < until) return name;
  return late;
}
