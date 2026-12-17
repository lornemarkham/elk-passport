import Link from "next/link";

/** Two doors: ideas, and the five boards they land on. */
export function CuriosityNav({ here }: { here: "explore" | "boards" }) {
  const cls = (on: boolean) =>
    `rounded-full px-4 py-2 text-sm font-semibold ${on ? "bg-white text-black" : "border border-white/40 text-white"}`;
  return (
    <nav aria-label="Something new" className="mt-5 flex flex-wrap gap-2">
      <Link
        href="/new"
        className={cls(here === "explore")}
        aria-current={here === "explore" ? "page" : undefined}
      >
        Find something new
      </Link>
      <Link
        href="/new/boards"
        className={cls(here === "boards")}
        aria-current={here === "boards" ? "page" : undefined}
      >
        My boards
      </Link>
    </nav>
  );
}
