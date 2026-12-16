"use client";

import { useState } from "react";
import { btn } from "./kit";

/**
 * Send a mountain's page to the crew. The phone's own share sheet where it
 * exists; otherwise the link is copied. Nothing is sent by Passport.
 */
export function ShareMountain({
  title,
  path,
  name = "SilverStar",
  className,
}: {
  title: string;
  path: string;
  /** The mountain, as the button says it. */
  name?: string;
  /** Replaces the Snow button style (the light mountain pages). */
  className?: string;
}) {
  const [note, setNote] = useState("");

  async function share() {
    const url = `${window.location.origin}${path}`;
    try {
      if (navigator.share) {
        await navigator.share({ title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setNote("Link copied. Paste it in the crew chat.");
    } catch {
      setNote("Couldn't share from here. Copy the address bar instead.");
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={share}
        className={className ?? `${btn} min-h-11`}
      >
        Share {name} with the crew
      </button>
      {note && (
        <span role="status" className="text-sm text-white">
          {note}
        </span>
      )}
    </div>
  );
}
