import { after } from "next/server";
import {
  changeSuggestions,
  contributor,
  handle,
  json,
  newId,
} from "@/lib/contributions/server";
import { Refused, submit } from "@/domain/contributions/actions";
import { parseReport } from "@/domain/contributions/report";
import { measure } from "@/lib/measure";
import {
  dashboardUrl,
  newSuggestionMail,
  sendToAdmin,
} from "@/app/christmas/_server/notify";

export const dynamic = "force-dynamic";

const LEAST_MS_ON_FORM = 1500;

/**
 * **Report a problem / suggest something about this page.** No account, no
 * name, no contact. Stored as a pending item in the community queue the
 * administrator already reviews (RG-8). The daily count is
 * `/api/feedback/daily`.
 */
export async function POST(request: Request) {
  return handle(request, "write", null, async (body) => {
    if (typeof body.company === "string" && body.company.trim() !== "")
      return json({ ok: true }, 201);
    const spent = Number(body.openedFor);
    if (!Number.isFinite(spent) || spent < LEAST_MS_ON_FORM)
      throw new Refused("That was quick — take a moment, then send it again.");
    const s = parseReport(body);
    const who = await contributor(request, body.device);
    const now = new Date();
    const result = await changeSuggestions((doc) => {
      const r = submit(doc, s, who.primary, newId(), now);
      return { doc: r.doc, result: r };
    });
    if (!result.repeat) {
      await measure("feedback_submitted", { experience: s.experience });
      const link = dashboardUrl(request, "/contribute/review");
      after(async () => {
        await sendToAdmin(
          newSuggestionMail(s.name, "other", s.experience, link),
        );
      });
    }
    return json({ ok: true }, 201);
  });
}
