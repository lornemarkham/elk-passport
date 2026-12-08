import { adventureKind } from "@/lib/adventures/kinds";

/**
 * **Share → join, counted without knowing who.**
 *
 * Two server events make the funnel: a link was made, and a link was used to
 * join. Each carries the surface (an adventure or a board) and, for an
 * adventure, its kind, a closed set from `ADVENTURE_KINDS`. Never the token,
 * the adventure or board id, a title, a name or a count of members: the same
 * rule `measure()` states. A kind Passport does not declare is sent as
 * `other`, so a database value can never become free text in analytics.
 *
 * Conversion is `Share: joined` ÷ `Share: link made`, per kind, in Vercel
 * Web Analytics (docs/product/growth-engine.md).
 */
export const SHARE_EVENTS = {
  made: "Share: link made",
  joined: "Share: joined",
} as const;

export type ShareSurface = "adventure" | "board";

export function shareProps(
  surface: ShareSurface,
  kind?: string | null,
): { surface: ShareSurface; kind: string } {
  if (surface === "board") return { surface, kind: "board" };
  return { surface, kind: kind && adventureKind(kind) ? kind : "other" };
}
