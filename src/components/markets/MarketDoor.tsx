"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

/**
 * **One line for a visitor who is near a market, and nothing for everyone
 * else.** It asks `/api/markets/near`, which answers only for a position near
 * Denver or Utah *and* only when Atlas holds enough there to be useful. For a
 * visitor in British Columbia it renders nothing, so Discovery is not pushed
 * down by a frame that is empty for them.
 */
export function MarketDoor({ className }: { readonly className?: string }) {
  const [market, setMarket] = useState<{ id: string; name: string } | null>(
    null,
  );
  useEffect(() => {
    let live = true;
    fetch("/api/markets/near")
      .then((r) => (r.ok ? r.json() : null))
      .then((body: { market?: { id: string; name: string } | null } | null) => {
        if (live && body?.market) setMarket(body.market);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);
  if (!market) return null;
  return (
    <p className={className} data-testid="market-door">
      <Link
        href={`/markets/${market.id}`}
        className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-black/10 bg-white px-3 text-[13px] font-semibold text-[#111] hover:border-black/30"
      >
        <span aria-hidden>📍</span>
        In {market.name}? See what&apos;s on today and this weekend →
      </Link>
    </p>
  );
}
