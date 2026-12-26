import type { ReactNode } from "react";
import Link from "next/link";
import { Alfa_Slab_One, Special_Elite } from "next/font/google";
import { CelebrationHost } from "@/components/snow/sesh/celebrate";

/**
 * Sesh Wars' own type: a slab poster face for the headlines and a
 * typewriter for the dossier labels. Scoped to /snow/sesh-wars — the rest
 * of Snow and Passport keep theirs.
 */
const display = Alfa_Slab_One({
  variable: "--font-sesh-display",
  subsets: ["latin"],
  weight: "400",
});
const type = Special_Elite({
  variable: "--font-sesh-type",
  subsets: ["latin"],
  weight: "400",
});

export default function SeshWarsLayout({ children }: { children: ReactNode }) {
  return (
    <div className={`${display.variable} ${type.variable}`}>
      <aside
        data-testid="whole-mountain-door"
        className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 bg-[#1a1712] px-4 py-3 pt-16 text-center text-sm text-[#efe6cf]"
      >
        <span>
          <strong className="text-[#f3c969]">Not a park rider?</strong> Sesh
          Wars is for the whole mountain: photos, trivia, bingo, outfits, après
          and more, with your crew. No public racing. Timed races happen only at
          organized, resort-run{" "}
          <Link href="/snow/sesh-wars/competitions" className="underline">
            local competitions
          </Link>
          .
        </span>
        <Link
          href="/snow/new?sesh=1"
          className="inline-flex min-h-11 items-center rounded-full border-2 border-[#efe6cf] bg-[#c8641e] px-5 font-extrabold text-white uppercase"
        >
          Start a crew sesh
        </Link>
      </aside>
      <CelebrationHost>{children}</CelebrationHost>
    </div>
  );
}
