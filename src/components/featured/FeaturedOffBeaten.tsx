import { OffBeatenCard } from "@/components/featured/OffBeatenCard";
import { offBeatenIn } from "@/domain/featured/offbeaten";
import { localDay } from "@/domain/experience/eventTime";
import { distanceKm } from "@/lib/environment/geo";

/** Off the Beaten Path features within a day's drive, between the shelves. */
const OFF_BEATEN_KM = 120;
export function FeaturedOffBeaten({
  at,
}: {
  at: { latitude: number; longitude: number };
}) {
  const near = offBeatenIn("go-have-a-day").filter(
    (f) => distanceKm(at, f.at) <= OFF_BEATEN_KM,
  );
  if (!near.length) return null;
  const today = localDay(new Date());
  return (
    <section
      aria-label="Off the beaten path"
      data-testid="discover-otbp"
      className="mx-auto my-6 grid max-w-[1200px] gap-4 px-4 md:grid-cols-2"
    >
      {near.map((f) => (
        <OffBeatenCard key={f.slug} featured={f} today={today} />
      ))}
    </section>
  );
}
