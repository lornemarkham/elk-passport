"use client";

import { useState, type ImgHTMLAttributes, type ReactNode } from "react";
import { failedBeforeHydration } from "@/lib/media/failedBeforeHydration";

/**
 * **A plain `<img>` that never shows the broken-image glyph** (QA-c451312c3541b643).
 * When the picture fails, before or after hydration, it renders `fallback`
 * (nothing by default) so the card's own ground shows instead.
 */
export function SafeImg({
  fallback = null,
  alt,
  ...rest
}: ImgHTMLAttributes<HTMLImageElement> & {
  readonly alt: string;
  readonly fallback?: ReactNode;
}) {
  const [failed, setFailed] = useState(false);
  if (failed) return <>{fallback}</>;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- publishers' own photographs
    <img
      {...rest}
      alt={alt}
      ref={failedBeforeHydration(() => setFailed(true))}
      onError={() => setFailed(true)}
    />
  );
}
