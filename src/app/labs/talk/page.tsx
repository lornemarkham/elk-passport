import type { Metadata } from "next";
import { currentUser } from "@/lib/auth/currentUser";
import { TalkLab } from "./_ui/TalkLab";
import "./talk.css";

export const metadata: Metadata = {
  title: "Say it — Passport Labs",
  description:
    "Talk to Go Have a Day: say what kind of night you want, see real places, save them, and build the evening — by voice, typing or tapping.",
};

export const dynamic = "force-dynamic";

/**
 * **`/labs/talk` — conversational discovery, a Labs experiment (M1183).**
 *
 * Typing, speaking and tapping are one conversation over one engine
 * (`lib/converse`). Every place is an Atlas record; plans are the Day
 * Builder's. Production Discovery (`/discovery`, `/`) is untouched.
 */
export default async function TalkPage() {
  // Signed in, saves also land in My Stuff. Auth down is "signed out", not an error.
  const reader = await currentUser().catch(() => null);
  return (
    <TalkLab
      signedIn={reader !== null}
      atlas={Boolean(process.env.ATLAS_API_URL)}
    />
  );
}
