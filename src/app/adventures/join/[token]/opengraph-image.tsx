import { visitorDb } from "@/lib/adventures/server";
import { describeInvite } from "@/lib/adventures/store";
import { TOKEN_PATTERN } from "@/lib/adventures/rules";
import {
  INVITE_OG_SIZE,
  inviteCard,
  inviteKindLabel,
} from "@/lib/seo/inviteCard";

export const alt = "An invitation on Go Have a Day";
export const size = INVITE_OG_SIZE;
export const contentType = "image/png";

/** The kind only, and only for a link that still works; see `inviteCard`. */
export default async function Image({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const described = TOKEN_PATTERN.test(token)
    ? await visitorDb()
        .then((db) => describeInvite(db, token))
        .catch(() => null)
    : null;
  return inviteCard(
    described?.state === "valid" ? inviteKindLabel(described.kind) : null,
  );
}
