import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import type { MountainToday } from "@/domain/snow/mountainRead";
import { PHOTOS, type PhotoId } from "../photos";

/** A section heading with a kicker, the page's one heading style. */
export function Head({
  id,
  kicker,
  title,
  action,
}: {
  readonly id: string;
  readonly kicker: string;
  readonly title: ReactNode;
  readonly action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 px-5 lg:px-8">
      <div>
        <p className="text-xs font-black tracking-[0.22em] text-[var(--sn-aurora)] uppercase">
          {kicker}
        </p>
        <h2
          id={id}
          className="mt-1 text-3xl leading-none font-black tracking-tight sm:text-4xl"
        >
          {title}
        </h2>
      </div>
      {action}
    </div>
  );
}

/** A row that swipes on a phone and is a grid on a desktop. */
export function Shelf({
  children,
  label,
  testId,
}: {
  readonly children: ReactNode;
  readonly label: string;
  readonly testId?: string;
}) {
  return (
    <div
      role="list"
      aria-label={label}
      data-testid={testId}
      className="flex snap-x snap-mandatory [scrollbar-width:none] gap-4 overflow-x-auto scroll-smooth px-5 pb-2 lg:grid lg:grid-cols-3 lg:overflow-visible lg:px-8 xl:grid-cols-4"
    >
      {children}
    </div>
  );
}

export const More = ({
  href,
  children,
}: {
  readonly href: string;
  readonly children: ReactNode;
}) => (
  <Link
    href={href}
    className="inline-flex min-h-11 items-center rounded-full border border-white/25 px-4 text-sm font-bold hover:bg-white/10"
  >
    {children}
  </Link>
);

/** The credit a Commons licence asks for, beside its photograph. */
export function Credit({ id }: { readonly id: PhotoId }) {
  const p = PHOTOS[id];
  return (
    <a
      href={p.page}
      target="_blank"
      rel="noreferrer"
      className="text-[10px] text-white/70 underline-offset-2 hover:underline"
      data-testid="photo-credit"
    >
      Photo: {p.author}, {p.taken} · {p.license}
    </a>
  );
}

/** A door: a photograph or a colour, a name, a line, and where it goes. */
export function Door({
  href,
  photo,
  tone = "from-[#18436b] to-[#07121f]",
  emoji,
  kicker,
  title,
  line,
  cta,
  testId,
  children,
}: {
  readonly href: string;
  readonly photo?: PhotoId;
  readonly tone?: string;
  readonly emoji?: string;
  readonly kicker: string;
  readonly title: string;
  readonly line: string;
  readonly cta: string;
  readonly testId?: string;
  readonly children?: ReactNode;
}) {
  return (
    <article
      data-testid={testId}
      className="group relative flex min-h-[260px] flex-col justify-end overflow-hidden rounded-[26px] border border-white/10 p-5"
    >
      {photo ? (
        <Image
          src={PHOTOS[photo].image}
          alt={PHOTOS[photo].alt}
          fill
          sizes="(min-width: 1024px) 33vw, 100vw"
          className="object-cover transition duration-700 group-hover:scale-[1.04] motion-reduce:transition-none"
          style={{ objectPosition: PHOTOS[photo].focus }}
        />
      ) : (
        <span
          aria-hidden="true"
          className={`absolute inset-0 bg-gradient-to-br ${tone}`}
        />
      )}
      <span
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-[#07121f] via-[#07121f]/80 to-[#07121f]/25"
      />
      <div className="relative space-y-2">
        {emoji && (
          <span aria-hidden="true" className="block text-4xl drop-shadow-lg">
            {emoji}
          </span>
        )}
        <p className="text-[11px] font-black tracking-[0.2em] text-[var(--sn-aurora)] uppercase">
          {kicker}
        </p>
        <h3 className="text-2xl leading-tight font-black text-white">
          {title}
        </h3>
        <p className="text-sm text-white/85">{line}</p>
        {children}
        <Link
          href={href}
          className="mt-1 inline-flex min-h-11 items-center rounded-full bg-white px-5 text-sm font-black text-[#07121f] transition hover:bg-[var(--sn-glow)] active:scale-95"
        >
          {cta} →
        </Link>
        {photo && (
          <p>
            <Credit id={photo} />
          </p>
        )}
      </div>
    </article>
  );
}

/** "2 h ago", from Atlas's own age for the reading. */
const age = (min?: number): string =>
  min === undefined
    ? ""
    : min < 60
      ? `${min} min ago`
      : `${Math.round(min / 60)} h ago`;

/**
 * **The snow in one line**, from Atlas's reading of the resort's own pages,
 * with its age. A stale reading says so; nothing is shown that was not read.
 */
export function SnowLine({ today }: { readonly today: MountainToday | null }) {
  const live = today?.live;
  if (!live || live.state === "unavailable")
    return (
      <p
        className="text-sm font-semibold text-white/85"
        data-testid="snow-line"
        data-reading="none"
      >
        Live snow numbers aren&apos;t in yet — the full report is below.
      </p>
    );
  const r = live.report;
  const bits = [
    r?.last24hCm !== undefined && { k: "new (24 h)", v: `${r.last24hCm} cm` },
    r?.baseCm !== undefined && { k: "base", v: `${r.baseCm} cm` },
    live.lifts && { k: "lifts open", v: `${live.lifts.open}/${live.lifts.of}` },
    live.trails && {
      k: "runs open",
      v: `${live.trails.open}/${live.trails.of}`,
    },
  ].filter(Boolean) as { k: string; v: string }[];
  return (
    <div data-testid="snow-line" data-reading={live.state}>
      <dl className="flex flex-wrap gap-2">
        {bits.map((b) => (
          <div
            key={b.k}
            className="rounded-2xl border border-white/15 bg-black/35 px-3 py-2 backdrop-blur"
          >
            <dt className="text-[10px] font-bold tracking-wide text-white/70 uppercase">
              {b.k}
            </dt>
            <dd className="text-xl leading-none font-black text-white">
              {b.v}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-[11px] text-white/75">
        {live.state === "fresh" ? "● Live" : "◆ Old reading"} · Atlas, from
        SilverStar&apos;s own report · {age(live.ageMinutes)}
      </p>
    </div>
  );
}
