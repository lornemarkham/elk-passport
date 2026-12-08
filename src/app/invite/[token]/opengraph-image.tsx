import { INVITE_OG_SIZE, inviteCard } from "@/lib/seo/inviteCard";

export const alt = "An invitation to a shared board on Go Have a Day";
export const size = INVITE_OG_SIZE;
export const contentType = "image/png";

/** A board's name is its owner's (see the page), so the card names none. */
export default function Image() {
  return inviteCard("shared board");
}
