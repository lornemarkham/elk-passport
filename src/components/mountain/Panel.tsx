import Image from "next/image";
import type { ReactNode } from "react";
import { PHOTOS, type PhotoId } from "@/components/silverstar/photos";
import type { ViewId } from "@/domain/mountain/views";

/**
 * **One category's panel** (M1975). Shown by the root's `data-view`; every
 * panel is in the page, so the address, a search engine and a reader with no
 * script all find it. The heading is the question the panel answers.
 *
 * `photo` (M1976) is a band of the mountain itself across the top: one of the
 * openly licensed photographs, credited and dated on the picture. It sets the
 * place; it is never a venue's picture.
 */
export function Panel({
  view,
  kicker,
  title,
  line,
  action,
  children,
  testId,
  id,
  photo,
}: {
  readonly view: ViewId | `${ViewId} ${ViewId}`;
  readonly kicker?: string;
  readonly title: ReactNode;
  readonly line?: ReactNode;
  readonly action?: ReactNode;
  readonly children: ReactNode;
  readonly testId?: string;
  readonly id?: string;
  readonly photo?: PhotoId;
}) {
  const hid = `${id ?? view.replace(" ", "-")}-h`;
  const band = photo ? PHOTOS[photo] : undefined;
  return (
    <section
      id={id}
      data-panel={view}
      aria-labelledby={hid}
      data-testid={testId}
      className="scroll-mt-20 space-y-5 pt-8"
    >
      {band && (
        <figure
          className="relative h-28 overflow-hidden rounded-3xl sm:h-44"
          data-testid="panel-photo"
        >
          <Image
            src={band.image}
            alt={band.alt}
            fill
            loading="lazy"
            sizes="(min-width: 1280px) 1216px, 100vw"
            className="object-cover"
            style={{ objectPosition: band.focus }}
          />
          <span
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/55 to-transparent"
          />
          <figcaption className="absolute right-3 bottom-1.5">
            <a
              href={band.page}
              target="_blank"
              rel="noreferrer"
              className="text-[10px] text-white/85 underline-offset-2 hover:underline"
            >
              Photo: {band.author}, {band.taken} · {band.license}
            </a>
          </figcaption>
        </figure>
      )}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          {kicker && (
            <p className="text-xs font-black tracking-[0.2em] text-[var(--mt-accent)] uppercase">
              {kicker}
            </p>
          )}
          <h2
            id={hid}
            className="mt-1 text-3xl leading-[1.05] font-black tracking-tight sm:text-4xl"
          >
            {title}
          </h2>
          {line && <p className="max-w-2xl pt-2 text-[#1b1712]/70">{line}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
