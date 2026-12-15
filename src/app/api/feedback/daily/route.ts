import { readSuggestions, json } from "@/lib/contributions/server";
import { dailyCounts } from "@/domain/contributions/report";

export const dynamic = "force-dynamic";

/**
 * **How much feedback arrived each day**: counts only, per UTC day and per
 * experience, so the daily outcome report (`elk-outcomes`) can read it. Public
 * by design: no ids, no words, no pages, no keys. When the store cannot be
 * read it says `null`, never a false zero.
 */
export async function GET() {
  try {
    const { doc } = await readSuggestions();
    return json({ days: dailyCounts(doc, new Date(), 14) });
  } catch {
    return json({ days: null, error: "unavailable" }, 503);
  }
}
