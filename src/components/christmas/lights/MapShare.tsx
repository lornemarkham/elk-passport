"use client";

import { useState } from "react";
import { Coffee, Share2, Users } from "lucide-react";

const PILL =
  "inline-flex min-h-11 items-center gap-2 rounded-full bg-white/15 px-4 text-sm font-bold";

/**
 * Share the Christmas Lights Map, and find a hot chocolate nearby.
 *
 * The share is the page's own address (it is public and carries the open
 * graph picture), through the phone's share sheet when there is one, else a
 * copied link. Facebook gets the standard sharer link, which sends nothing
 * of ours until the person confirms it there. Hot chocolate is a Google
 * Maps search around the map's town: nothing is listed or invented here.
 */
export function MapShare({ town }: { readonly town: string }) {
  const [said, setSaid] = useState<string | null>(null);
  const url = () => `${location.origin}/christmas/lights`;
  async function share() {
    const text = "The Okanagan Christmas Lights Map — find displays near you.";
    try {
      if (navigator.share) {
        await navigator.share({
          title: "Christmas Lights Map",
          text,
          url: url(),
        });
        return;
      }
      await navigator.clipboard.writeText(url());
      setSaid("Link copied — paste it anywhere.");
    } catch {
      setSaid(url());
    }
  }
  return (
    <>
      <button
        type="button"
        onClick={() => void share()}
        className={PILL}
        data-testid="map-share"
      >
        <Share2 className="h-4 w-4" aria-hidden /> Share the map
      </button>
      <a
        href="https://www.facebook.com/sharer/sharer.php?u=https%3A%2F%2Fgohaveaday.com%2Fchristmas%2Flights"
        target="_blank"
        rel="noopener noreferrer"
        className={PILL}
        data-testid="map-share-facebook"
      >
        <Users className="h-4 w-4" aria-hidden /> Share on Facebook
      </a>
      <a
        href={`https://www.google.com/maps/search/${encodeURIComponent(`hot chocolate near ${town}`)}`}
        target="_blank"
        rel="noopener noreferrer"
        className={PILL}
        data-testid="hot-chocolate"
      >
        <Coffee className="h-4 w-4" aria-hidden /> Hot chocolate nearby
      </a>
      {said && (
        <p className="w-full text-sm text-white/85" role="status">
          {said}
        </p>
      )}
    </>
  );
}
