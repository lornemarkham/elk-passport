import { ImageResponse } from "next/og";
import { adventureKind } from "@/lib/adventures/kinds";

export const INVITE_OG_SIZE = { width: 1200, height: 630 };

/**
 * **What a shared invitation unfolds into in a message.**
 *
 * The kind of thing ("Snow Day", "Christmas Adventure") and the brand, and
 * nothing else. Not the adventure's title, its places, its date or who is in
 * it: a link that leaked would otherwise leak them, which is the same rule
 * the landing page keeps (`/invite/[token]`, `describeInvite`). A link that
 * is dead or unknown gets the same card with no kind, so the picture says
 * nothing about whether a token is real.
 */
export function inviteCard(kindLabel: string | null) {
  const what = kindLabel ? `a ${kindLabel}` : "an adventure";
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 72,
        background:
          "linear-gradient(150deg,#14213d 0%,#1f4e5f 60%,#e07a3f 140%)",
        color: "white",
      }}
    >
      <div style={{ display: "flex", fontSize: 34, fontWeight: 800 }}>
        Go Have a Day
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        <div
          style={{
            display: "flex",
            fontSize: 30,
            fontWeight: 700,
            letterSpacing: 3,
            color: "#ffd9a8",
          }}
        >
          YOU&apos;RE INVITED
        </div>
        <div
          style={{
            display: "flex",
            fontSize: 72,
            fontWeight: 800,
            lineHeight: 1.08,
          }}
        >
          {`Join ${what}`}
        </div>
      </div>
      <div style={{ display: "flex", fontSize: 28, color: "#d7e3ea" }}>
        Open the link to see the plan and who&apos;s going.
      </div>
    </div>,
    INVITE_OG_SIZE,
  );
}

/**
 * What to call a kind on the card: its label, except the generic day, whose
 * label is the brand ("Go Have A Day"). Unknown kinds get no label.
 */
export function inviteKindLabel(
  kind: string | null | undefined,
): string | null {
  if (!kind) return null;
  if (kind === "day") return "day out";
  return adventureKind(kind)?.label ?? null;
}

/** "Join a Snow Day" / "Join an adventure", for titles and alt text. */
export function inviteTitle(kindLabel: string | null): string {
  return `Join ${kindLabel ? `a ${kindLabel}` : "an adventure"} on Go Have a Day`;
}
