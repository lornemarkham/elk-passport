#!/usr/bin/env node
// Publish founder-approved media from a private staging folder into the repo.
//
//   node scripts/otbp/approve-media.mjs <slug> <staging-dir> --approve v01,p02 --as "Name"
//        [--recommendation "Your words" --recommendation-by "Name"]
//
// Only the ids named in --approve are copied into
// public/off-the-beaten-path/<slug>/ and marked approved (who, when).
// Everything else stays private in staging. Items need alt text. Nothing here
// uploads or pushes: review `git diff`, commit, and the release runner ships it.
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { join, resolve } from "node:path";

const args = process.argv.slice(2);
const [slug, staging] = args;
const flag = (n) => {
  const i = args.indexOf(`--${n}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const ids = (flag("approve") ?? "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
const by = flag("as");
const rec = flag("recommendation");
if (!slug || !staging || !by || (!ids.length && !rec)) {
  console.error(
    'usage: approve-media.mjs <slug> <staging-dir> --approve v01,p02 --as "Name" [--recommendation "words"]',
  );
  process.exit(1);
}
const root = resolve(new URL("../..", import.meta.url).pathname);
const manifestPath = join(
  root,
  "src/domain/featured/offbeaten",
  `${slug}.media.json`,
);
const dest = join(root, "public/off-the-beaten-path", slug);
const draft = JSON.parse(
  readFileSync(join(staging, "media.draft.json"), "utf8"),
);
const live = existsSync(manifestPath)
  ? JSON.parse(readFileSync(manifestPath, "utf8"))
  : { items: [] };
const today = new Date().toISOString().slice(0, 10);
mkdirSync(dest, { recursive: true });

for (const id of ids) {
  const item = draft.items.find((i) => i.id === id);
  if (!item) throw new Error(`No item ${id} in media.draft.json`);
  if (!item.alt?.trim())
    throw new Error(
      `${id} needs alt text (what the picture shows) before it can be published`,
    );
  for (const f of [item.file, item.thumb, item.large].filter(Boolean)) {
    if (!existsSync(join(staging, f))) throw new Error(`Missing file ${f}`);
    copyFileSync(join(staging, f), join(dest, f));
  }
  const approved = {
    ...item,
    approved: true,
    approvedBy: by,
    approvedOn: today,
  };
  live.items = [...live.items.filter((i) => i.id !== id), approved];
  console.log(`published ${id}`);
}
if (rec)
  live.recommendation = {
    text: rec,
    by: flag("recommendation-by") ?? by,
    approved: true,
    approvedBy: by,
    approvedOn: today,
  };
writeFileSync(manifestPath, JSON.stringify(live, null, 2) + "\n");
console.log(
  `Wrote ${manifestPath}. Now: git add public/off-the-beaten-path src/domain/featured/offbeaten && git commit`,
);
