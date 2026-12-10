# Christmas: cache the per-age verdict, not the aged slice (design, not built)

Status: PROPOSED (M1553, from M1518). Needs its own brief before any code.

## Problem

On production a family ask (`ages=…`) is its own `sharedPiece` key set: 11 pieces
of up to 363 KB, each a cold Atlas corpus read (~24 s). A key becomes retrievable
3–10 min after its fill (M1518 probes), so a "warm" family ask is the 6 s
`AGE_WAIT_MS` grace plus the warm age-less read, with the `age-unchecked` note.

## Design

- Keep one shared age-less slice per town/day/km (already cached, already warmed).
- Add one Data Cache item per (town, day, youngest age): `{ [subjectId]: forAge }`,
  about 90 KB, far under the 2 MB limit, one entry instead of 11 pieces.
- `sharedFinds` for an aged ask reads the age-less slice and the verdict map in
  parallel and merges `forAge` onto the slice in memory. No piece set per age.
- Stamp the map with the stamp of the slice it was computed against; a mismatch
  is the "two fills" case and falls back to today's direct read (same warning).
- Cold: the map is built from the same Atlas read the age-less slice already
  needs, so a cold aged ask costs about one cold read, not two.
- `AGE_WAIT_MS` stays as the bound for a cold map; `ageUnchecked` keeps its meaning.

## Tests to write with it

- Unit: merge of map onto slice equals today's `forAge` output on the committed corpus.
- Unit: stamp mismatch falls back to the direct read.
- e2e: the existing "a cold Atlas does not add the wait" spec still passes.
- Production: `~/scratch/m1488/stream.mjs` on a never-read family day, then +3 and +10 min.

## Open before building

- Whether the 3–10 min visibility lag is per key size at all (M1518 says size is not
  the cause). The map removes 10 of 11 keys per age; if lag is per fill, it only
  shortens the cold path. The "two fills" log line (c122f2f) is the evidence that
  decides this, and nobody has read it yet.
