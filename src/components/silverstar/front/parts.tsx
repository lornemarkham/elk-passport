import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { PHOTOS, type PhotoId } from "../photos";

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
