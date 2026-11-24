"use client";

import { useEffect, useRef, useState } from "react";

/**
 * A provider's logo from TMDB, or nothing at all: the provider's name is
 * always printed beside it, so a logo that fails to load must not leave a
 * broken-image icon in its place.
 */
export function ProviderLogo({
  src,
  size,
}: {
  readonly src: string;
  readonly size: number;
}) {
  const [failed, setFailed] = useState(false);
  const img = useRef<HTMLImageElement>(null);
  // The error can fire before hydration; a finished load with no pixels is one.
  useEffect(() => {
    const el = img.current;
    if (el?.complete && el.naturalWidth === 0) setFailed(true);
  }, []);
  if (failed) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- 92px remote logo, fixed size
    <img
      ref={img}
      src={src}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      className="shrink-0 rounded-md"
      style={{ width: size, height: size }}
      onError={() => setFailed(true)}
    />
  );
}
