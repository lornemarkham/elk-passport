import type { Place } from "@/lib/data/types";
import { siteUrl } from "./site";

/**
 * schema.org markup for a place page, from what Atlas states and nothing
 * more: no rating, no price, no opening hours reformatted into a claim. Fields
 * Atlas does not hold are omitted rather than guessed.
 */
export function placeJsonLd(place: Place): Record<string, unknown> {
  const coords = place.geometry?.coordinates;
  return {
    "@context": "https://schema.org",
    "@type": "TouristAttraction",
    name: place.name,
    url: siteUrl(`/places/${encodeURIComponent(place.id)}`),
    ...(place.description ? { description: place.description } : {}),
    ...(place.imageUrl ? { image: place.imageUrl } : {}),
    ...(place.address
      ? { address: { "@type": "PostalAddress", streetAddress: place.address } }
      : {}),
    // Atlas stores [longitude, latitude].
    ...(coords && coords.length >= 2
      ? {
          geo: {
            "@type": "GeoCoordinates",
            latitude: coords[1],
            longitude: coords[0],
          },
        }
      : {}),
  };
}
