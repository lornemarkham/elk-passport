import { OffBeatenSection } from "@/components/featured/OffBeatenCard";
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
    <OffBeatenSection
      items={near}
      today={today}
      testId="discover-otbp"
      className="mx-auto my-8 max-w-[1200px] px-4"
    />
  );
}
