"use client";

import { useState } from "react";
import { btn } from "./kit";

/**
 * Send the SilverStar page to the crew. The phone's own share sheet where it
 * exists; otherwise the link is copied. Nothing is sent by Passport.
 */
export function ShareMountain({
  title,
  path,
}: {
  title: string;
  path: string;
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
      <button type="button" onClick={share} className={`${btn} min-h-11`}>
        Share SilverStar with the crew
      </button>
      {note && (
        <span role="status" className="text-sm">
          {note}
        </span>
      )}
    </div>
  );
}
