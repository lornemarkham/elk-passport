/**
 * **How this answer came by its Atlas read, printed where a probe can read it**
 * (M1832). `iamoctober.com/` stalled for 23–30 s on cold instances on
 * 2026-12-14 with the shared slice live (M1830), and from outside nothing
 * said whether the Data Cache missed, its pieces came from two fills, or the
 * read failed and fell back to Atlas; the function logs are not readable
 * from here. `OctoberRead.via` says, and this prints it, hidden, as
 * `data-october-read` on October's Discover, Home and My October. Off Vercel
 * there is no note and nothing is printed.
 */
export function OctoberReadNote({ via }: { readonly via?: string }) {
  if (!via) return null;
  return <span hidden data-october-read={via} />;
}

/** The note out of a page's HTML, for a probe. */
export function octoberReadVia(html: string): string | undefined {
  const match = /data-october-read="([^"]*)"/.exec(html);
  return match
    ? match[1].replace(/&quot;/g, '"').replace(/&amp;/g, "&")
    : undefined;
}
