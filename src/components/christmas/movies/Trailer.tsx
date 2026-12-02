"use client";

import { Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/**
 * **A trailer that stays on the page.** The same architecture as October's:
 * YouTube's own still until someone asks, then a `youtube-nocookie` embed, so
 * a page of films loads one image each and sets no cookie. The id was checked
 * as embeddable (`movieFacts.ts`).
 */
export function Trailer({
  id,
  title,
  kind = "trailer",
  className = "",
  playLabel,
}: {
  readonly id: string;
  readonly title: string;
  readonly kind?: "trailer" | "clip";
  readonly className?: string;
  readonly playLabel?: string;
}) {
  const [playing, setPlaying] = useState(false);
  // **A still that fails leaves the plate, not a broken frame** (M1359: on
  // production with img.youtube.com blocked, five trailers kept a failed
  // image where the Poster beside them had already fallen back). The black
  // plate, the play badge and the label are the designed state without it.
  // A picture that failed before this hydrated never fires `onError` again,
  // so what the browser already knows is read once on mount.
  const [stillFailed, setStillFailed] = useState(false);
  const still = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const img = still.current;
    if (img && img.complete && img.naturalWidth === 0) setStillFailed(true);
  }, []);
  const noun = kind === "clip" ? "preview" : "trailer";
  if (playing)
    return (
      <div
        className={`relative aspect-video overflow-hidden rounded-2xl bg-black ${className}`}
      >
        <iframe
          data-testid="trailer-embed"
          src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`}
          title={`${title} — ${noun}`}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          className="absolute inset-0 h-full w-full"
        />
      </div>
    );
  return (
    <button
      type="button"
      data-testid="trailer-play"
      aria-label={`Play the ${noun} for ${title}`}
      onClick={() => setPlaying(true)}
      className={`group relative block aspect-video w-full overflow-hidden rounded-2xl bg-black ${className}`}
    >
      {!stillFailed && (
        // eslint-disable-next-line @next/next/no-img-element -- YouTube's own still
        <img
          ref={still}
          src={`https://img.youtube.com/vi/${id}/hqdefault.jpg`}
          alt=""
          loading="lazy"
          onError={() => setStillFailed(true)}
          className="h-full w-full object-cover opacity-90 transition duration-300 group-hover:opacity-100"
        />
      )}
      <span className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
      <span className="absolute inset-0 flex items-center justify-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#b3242f] text-white shadow-lg ring-2 ring-white/70 transition group-hover:scale-105">
          <Play className="ml-0.5 h-6 w-6 fill-current" aria-hidden />
        </span>
      </span>
      <span className="absolute bottom-2 left-3 text-xs font-bold tracking-wider text-white uppercase">
        {playLabel ??
          (kind === "clip" ? "Watch the preview" : "Watch the trailer")}
      </span>
    </button>
  );
}
