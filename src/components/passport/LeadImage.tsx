"use client";

import { useState, type ReactNode } from "react";
import { failedBeforeHydration } from "@/lib/media/failedBeforeHydration";

/**
 * **A subject's lead picture, or what the page shows without one.**
 *
 * Atlas hands the page a publisher's address, and publishers take pictures
 * down (QA-2b7cb410ca425c9d: a Conexus Arts Centre poster that answers 404).
 * A picture that fails, before hydration or after, gives way to `fallback`,
 * the same thing a subject with no picture shows, so a broken-image glyph
 * never stays on the page.
 */
export function LeadImage({
  src,
  alt = "",
  className,
  fallback = null,
}: {
  readonly src: string;
  readonly alt?: string;
  readonly className?: string;
  readonly fallback?: ReactNode;
}) {
  const [failed, setFailed] = useState(false);
  if (failed) return <>{fallback}</>;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={failedBeforeHydration(() => setFailed(true))}
      src={src}
      alt={alt}
      className={className}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}
