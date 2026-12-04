"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * **A film still that is never left broken.** The trailer's own thumbnail
 * comes from a host Passport does not control; when it fails to load the
 * browser leaves a broken-image frame where the poster should be. This swaps
 * in the designed key art instead, so a card never shows a blank box (the
 * Poster's own rule, checked by "when every picture fails" in
 * `e2e/christmas.spec.ts`; M1354).
 */
export function Still({
  src,
  alt,
  priority,
  fallback,
  width = 480,
  height = 720,
}: {
  readonly src: string;
  readonly alt: string;
  readonly priority: boolean;
  /** The key art shown once the picture has failed. */
  readonly fallback: ReactNode;
  /** The picture's own size: a 2:3 poster unless said otherwise. */
  readonly width?: number;
  readonly height?: number;
}) {
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLImageElement>(null);
  // A picture that failed before this hydrated never fires `onError` again,
  // so what the browser already knows is read once on mount.
  useEffect(() => {
    const img = ref.current;
    if (img && img.complete && img.naturalWidth === 0) setFailed(true);
  }, []);
  if (failed) return <>{fallback}</>;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- 480px static files, already sized
    <img
      ref={ref}
      src={src}
      alt={alt}
      width={width}
      height={height}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      onError={() => setFailed(true)}
    />
  );
}
