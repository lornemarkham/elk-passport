import type { Metadata } from "next";
import { decodeShare, total } from "@/domain/curiosity/shelves";
import { BoardsView } from "@/components/curiosity/BoardsView";

export const metadata: Metadata = {
  title: "My boards — Something new",
  description: "Five boards for the things you want to learn, try and do.",
  robots: { index: false },
};

/**
 * `/new/boards` — the person's five boards (kept on their device), or a
 * board a friend shared as `?b=…`, read-only until copied.
 */
export default async function BoardsPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const q = (await searchParams) ?? {};
  const raw = Array.isArray(q.b) ? q.b[0] : q.b;
  const shared = raw ? decodeShare(raw) : undefined;
  return (
    <BoardsView
      shared={shared && total(shared) > 0 ? shared : undefined}
      sharedGiven={Boolean(raw)}
    />
  );
}
