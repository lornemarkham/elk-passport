import { Card, Source } from "./kit";
import { depth, type Units } from "@/domain/mountain/units";
import {
  openText,
  readingLine,
  type Directory,
  type MountainToday as Today,
  type Village,
  type VillageEntry,
} from "@/domain/snow/mountainRead";

const ChipLink = ({ href, children }: { href: string; children: string }) => (
  <a
    className="inline-flex min-h-11 items-center rounded-full border border-current px-4 text-sm font-semibold"
    href={href}
    target="_blank"
    rel="noreferrer"
  >
    {children} ↗
  </a>
);

const depthOr = (n: number | undefined, units?: Units) =>
  n === undefined ? "—" : depth(n, units);
/** "2026-12-04" → "Fri, Dec 4"; anything that isn't a date stays as Atlas wrote it. */
const ymdWords = (v: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(v)
    ? new Date(`${v}T12:00:00`).toLocaleDateString("en-CA", {
        weekday: "short",
        month: "short",
        day: "numeric",
      })
    : v;

/**
 * **The mountain today, from Atlas.** Snow, lifts, trails, the forecast, the
 * cameras, the maps and the terrain — each live number beside when it was
 * read. Atlas judges freshness; Passport re-checks it on its own clock, so a
 * cached answer can only grow older, and words it.
 */
export function MountainTodaySection({
  today,
  resortConditionsUrl,
  zone,
  units,
}: {
  today: Today;
  resortConditionsUrl?: string;
  /** The resort's time zone, for the time a reading was taken. */
  zone?: string;
  units?: Units;
}) {
  const line = readingLine(today.live, new Date(), zone);
  const r = today.live.report;
  const t = today.terrain;
  return (
    <div className="space-y-4">
      <p className="text-sm opacity-80">
        <Source kind={line.kind}>Atlas · mountain conditions</Source>{" "}
        {line.text}
        {today.live.note ? ` ${today.live.note}` : ""}
      </p>
      {line.kind !== "missing" && (
        <Card
          className="space-y-3"
          data-testid="silverstar-conditions"
          data-reading={line.kind === "live" ? "fresh" : "stale"}
        >
          {line.kind === "stale" && (
            <p className="text-sm font-bold">
              Stale reading: these were the numbers then, not now.
            </p>
          )}
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <dt className="text-xs font-bold uppercase opacity-70">Base</dt>
              <dd className="text-2xl font-black">
                {depthOr(r?.baseCm, units)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase opacity-70">24 h</dt>
              <dd className="text-2xl font-black">
                {depthOr(r?.last24hCm, units)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase opacity-70">7 days</dt>
              <dd className="text-2xl font-black">
                {depthOr(r?.last7dCm, units)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase opacity-70">Season</dt>
              <dd className="text-2xl font-black">
                {depthOr(r?.seasonTotalCm, units)}
              </dd>
            </div>
          </dl>
          <p className="font-semibold">
            {openText(today.live.lifts, "lifts")} ·{" "}
            {openText(today.live.trails, "trails")}
          </p>
          {today.season?.alpineOpening && (
            <p className="text-sm opacity-80">
              Alpine opening {ymdWords(today.season.alpineOpening)}
              {today.season.label?.includes("tentative") ? " (tentative)" : ""}
              {today.season.nightSkiing
                ? ` · night skiing ${today.season.nightSkiing}`
                : ""}
              .
            </p>
          )}
          {r?.reportedAt && (
            <p className="text-sm opacity-80">
              Snow report dated {r.reportedAt}.
            </p>
          )}
          {r && r.narrative.length > 1 && (
            <details className="text-sm">
              <summary className="min-h-11 cursor-pointer py-2 font-semibold">
                The resort&apos;s morning report
              </summary>
              <ul className="space-y-1 pt-1 opacity-90">
                {r.narrative.slice(1, 8).map((l, i) => (
                  <li key={i}>{l}</li>
                ))}
              </ul>
            </details>
          )}
        </Card>
      )}
      {line.kind !== "missing" && today.live.forecast.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-lg font-bold">
            {line.kind === "stale"
              ? "Forecast, from the stale reading"
              : "Forecast"}
          </h3>
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {today.live.forecast.map((d) => (
              <li key={d.day}>
                <Card className="h-full text-sm">
                  <p className="font-bold">{d.day}</p>
                  <p>{d.sky}</p>
                  <p className="opacity-80">{d.highLow}</p>
                  <p className="opacity-80">
                    {d.snowCm > 0
                      ? `${depth(d.snowCm, units)} snow`
                      : "No snow"}
                  </p>
                </Card>
              </li>
            ))}
          </ul>
        </div>
      )}
      {t && (
        <div className="space-y-2">
          <h3 className="text-lg font-bold">
            The terrain
            <span className="ml-2 text-sm font-normal opacity-70">
              {t.total} named runs · the resort&apos;s own ratings
            </span>
          </h3>
          <p className="text-sm" data-testid="silverstar-terrain">
            🟢 {t.green} green · 🔵 {t.blue} blue · ⚫ {t.black} black · ⚫⚫{" "}
            {t.doubleBlack} double black
          </p>
        </div>
      )}
      <div className="space-y-2">
        <h3 className="text-lg font-bold">Trail maps &amp; cameras</h3>
        <ul className="flex flex-wrap gap-2">
          {today.maps.map((m) => (
            <li key={m.id}>
              <ChipLink href={m.url}>{m.title}</ChipLink>
            </li>
          ))}
          {today.webcams.map((w) => (
            <li key={w.id}>
              <ChipLink href={w.url}>{`📷 ${w.title}`}</ChipLink>
            </li>
          ))}
          {resortConditionsUrl && (
            <li>
              <ChipLink href={resortConditionsUrl}>Full snow report</ChipLink>
            </li>
          )}
        </ul>
        <p className="text-xs opacity-70">
          Maps and cameras are the resort&apos;s own; they open on its site.
        </p>
      </div>
      {today.parks.length > 0 && (
        <p className="text-sm opacity-80">
          Terrain parks: {today.parks.map((p) => p.name).join(" · ")}.
        </p>
      )}
    </div>
  );
}

const MEAL = new Set(["food", "apres"]);

function Venue({ v }: { v: VillageEntry }) {
  // Newest menu first: the resort dates each PDF.
  const menus = [...v.menus].sort(
    (a, b) =>
      Date.parse(b.lastModified ?? "") - Date.parse(a.lastModified ?? ""),
  );
  return (
    <li>
      <Card className="h-full space-y-1">
        <p className="font-semibold">{v.name}</p>
        <p className="text-sm opacity-80">
          {v.km <= 0.1 ? "In the village" : `${v.km} km`}
          {v.subtype ? ` · ${v.subtype.replace(/_/g, " ")}` : ""}
        </p>
        {v.description && (
          <p className="line-clamp-3 text-sm">{v.description}</p>
        )}
        {menus[0] && (
          <p className="pt-1 text-sm">
            <a
              className="font-semibold underline"
              href={menus[0].url}
              target="_blank"
              rel="noreferrer"
            >
              Menu ↗
            </a>
          </p>
        )}
      </Card>
    </li>
  );
}

/** Where to eat and drink at the resort, and what the resort offers beyond skiing. */
export function VillageSection({
  village,
  directory,
  diningUrl,
}: {
  village: Village | null;
  directory: Directory | null;
  diningUrl?: string;
}) {
  const venues = (village?.entries ?? []).filter((e) => MEAL.has(e.group));
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h3 className="text-lg font-bold">
          Eat &amp; drink in the village
          <span className="ml-2 text-sm font-normal opacity-70">
            {village
              ? `${venues.length} in Atlas within 2.5 km`
              : "Atlas isn't answering"}
          </span>
        </h3>
        {venues.length > 0 && (
          <ul
            className="grid gap-3 sm:grid-cols-2"
            data-testid="silverstar-venues"
          >
            {venues.map((v) => (
              <Venue key={v.id} v={v} />
            ))}
          </ul>
        )}
        {diningUrl && (
          <p className="text-sm opacity-80">
            The resort lists more places to eat than Atlas holds yet:{" "}
            <a
              className="font-semibold underline"
              href={diningUrl}
              target="_blank"
              rel="noreferrer"
            >
              all restaurants &amp; cafés ↗
            </a>
          </p>
        )}
      </div>
      {directory && directory.activities.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-lg font-bold">
            Things to do
            <span className="ml-2 text-sm font-normal opacity-70">
              {directory.activities.length} the resort lists
            </span>
          </h3>
          <ul
            className="grid gap-2 sm:grid-cols-2"
            data-testid="silverstar-activities"
          >
            {directory.activities.map((a) => (
              <li key={a.id}>
                <Card className="h-full space-y-1 text-sm">
                  <p className="font-semibold">
                    <a href={a.url} target="_blank" rel="noreferrer">
                      {a.title} ↗
                    </a>
                  </p>
                  {a.note && <p className="opacity-85">{a.note}</p>}
                </Card>
              </li>
            ))}
          </ul>
        </div>
      )}
      {directory && directory.services.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-lg font-bold">Rentals, lessons &amp; services</h3>
          <ul
            className="flex flex-wrap gap-2"
            data-testid="silverstar-services"
          >
            {directory.services.map((s) => (
              <li key={s.id}>
                <ChipLink href={s.url}>{s.title}</ChipLink>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
