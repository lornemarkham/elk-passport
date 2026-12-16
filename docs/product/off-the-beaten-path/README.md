# Off the Beaten Path — featured experiences

First one: **Avaware** (`/off-the-beaten-path/avaware`), M1912. Owner brief: a
human, visual page for Bradley Atkins' avalanche training at SilverStar.

## Architecture (reuse for the next one)

- `src/domain/featured/offbeaten/model.ts` — the contract: every fact is
  `Sourced` (page + day read); media and the founder's recommendation publish
  only with `approved` + `approvedBy` + `approvedOn`.
- `<slug>.ts` + `<slug>.media.json` — one entry per featured experience, listed
  in `index.ts`. Adding an entry gives it the page, card, sitemap-ready slug and
  mounts (`in: ["snow", "silverstar", "go-have-a-day"]`).
- Pages `/off-the-beaten-path` and `/off-the-beaten-path/[slug]`; the card
  (`components/featured/OffBeatenCard.tsx`) is mounted on SilverStar, Snow home,
  Discover (within 120 km) and `/local`.
- Save/share/invite: `OffBeatenActions` — save is per-device (localStorage);
  invite opens the phone's text composer. HYPOTHESIS: move save to boards once
  Atlas holds the entity (boards key on Atlas ids). Reverse: none needed.

## Media workflow (no new paid service; originals never leave the Mac)

Media ships as static files in `public/off-the-beaten-path/<slug>/` through the
normal git → release runner path. Nothing is public until approved.

On the Mac, in the passport checkout (one-time: `brew install ffmpeg`):

```bash
cd ~/path/to/passport
scripts/otbp/prepare-media.sh avaware ~/Desktop/avaware      # compress, thumbnails, strip GPS → ~/otbp-staging/avaware (private)
open ~/otbp-staging/avaware                                   # watch/look at everything
# edit ~/otbp-staging/avaware/media.draft.json: write alt + caption for each item
node scripts/otbp/approve-media.mjs avaware ~/otbp-staging/avaware \
  --approve v01,v02,p01,p02,p03 --as "Your Name" \
  --recommendation "Your own words about taking the course." --recommendation-by "Your Name"
git add public/off-the-beaten-path src/domain/featured/offbeaten
git commit -m "Avaware: approved footage" && git push
```

Only ids passed to `--approve` are copied into the repo; the rest stay in
staging. Videos: 1280 px H.264/AAC, `+faststart`, poster JPEG, `preload=none`
with `playsInline` so phones play in-page. Keep clips short (a few MB each).
The test suite fails if an approved item lacks its file.

## Atlas request (not yet made)

Atlas holds no Avaware entity. Passport read avaware.ca on 2026-12-15 (see
`avaware.ts`); please verify and hold as an Organization (Brad Atkins, owner
and instructor, Vernon/SilverStar), its AST 1 / sled / guiding offers, and the
course calendar. Open: the site's $325/$375 vs the "$367.50" payment step; no
published kit list or prerequisites. When Atlas holds it, set `atlasId` and
read facts from Atlas.

## M1925 — visual polish (2026-12-15)

- Card and page now lead with real photographs from avaware.ca (Brad's own
  portrait, action shots), approved by Lorne's brief and recorded in
  `avaware.media.json` (`role: "person" | "hero"` picks Brad's portrait and the
  top picture). The drawn ridge is only the fallback when nothing is approved.
- **Rights, to confirm with Brad:** the photos are Avaware's, taken from its
  public site for this featured page. Ask Brad to confirm he is happy with them
  and send originals if he prefers.
- The section is `OffBeatenSection` (heading + one grid for every mount); one
  experience renders wide, two or more as a grid.

## M1926 — "I did this!" / "Been there. Done that." (text, phase one)

- `src/domain/featured/offbeaten/stories.ts` (pure rules + tests),
  `src/lib/featured/stories.ts` (store), `POST|GET
/api/off-the-beaten-path/<slug>/stories`, `BeenThereDoneThat.tsx`.
- Signed-in only. Private by default; public needs an explicit choice, a
  name to show and at least a sentence. An administrator's shared words show
  at once, anyone else's wait for an administrator (Publish / Hide on the
  page). `ADMIN_EMAILS` on the server decides who is an administrator.
- Never shown: the author key or email. Authors can edit and remove. The
  section links the official avalanche forecast first (HUM-05 rule).
- Works for any featured experience: it is keyed on the slug.
