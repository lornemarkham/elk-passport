"use client";

import { useState } from "react";
import type { Stop } from "@/domain/silverstar/stops";

/**
 * A place's own photograph, or the plain frame: never a broken image and
 * never a borrowed one (doctrine §12, 2026-11-13). A picture that fails to
 * load drops to the frame rather than printing its caption.
 */
export function StayPhoto({ stop }: { readonly stop: Stop }) {
  const [broken, setBroken] = useState(false);
  if (!stop.picture || broken)
    return (
      <span
        aria-hidden="true"
        className="flex aspect-[4/3] items-center justify-center bg-[#ece7df] text-5xl"
        data-testid="card-no-photo"
      >
        🛏️
      </span>
    );
  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={stop.picture.src}
      alt={stop.title}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setBroken(true)}
      className="aspect-[4/3] w-full object-cover"
    />
  );
}
