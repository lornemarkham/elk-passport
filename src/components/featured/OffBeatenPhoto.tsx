"use client";

import { useState } from "react";
import { MapPin } from "lucide-react";
import { failedBeforeHydration } from "@/lib/media/failedBeforeHydration";

/**
 * **A tile photograph that may not load.** The pictures are publishers' own
 * (Atlas-hosted or the organiser's site), so one can 404 or refuse a
 * hot-link. A visitor must never see the broken-image glyph (QA-c451312c3541b643):
 * when the picture fails, before or after hydration, the tile shows a quiet
 * place-mark on the same ground and the card stays whole.
 */
export function OffBeatenPhoto({
  src,
  alt,
}: {
  readonly src: string;
  readonly alt: string;
}) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <div
        data-testid="obp-photo-fallback"
        className="absolute inset-0 flex items-center justify-center bg-[#0b1d33]/90"
      >
        <MapPin className="h-8 w-8 text-white/50" aria-hidden />
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- own or Atlas-hosted photographs
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      ref={failedBeforeHydration(() => setFailed(true))}
      onError={() => setFailed(true)}
      className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
    />
  );
}
