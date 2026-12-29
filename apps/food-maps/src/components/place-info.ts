import type { FoodLocation, Verdict } from "@tanjd/food-maps-data";

export const verdicts: { value: Exclude<Verdict, "">; label: string }[] = [
  { value: "again", label: "Again" },
  { value: "fine", label: "Fine" },
  { value: "skip", label: "Skip" },
];

/** A short neighbourhood name from an address, or "" if there is none. */
export function neighbourhood(address = "", city = ""): string {
  const parts = address
    .split(",")
    .map((part) => part.trim())
    .slice(0, -1); // drop the country
  const cityAt = parts.findLastIndex((part) =>
    part.toLowerCase().includes(city.toLowerCase()),
  );
  const before = parts.slice(0, cityAt < 0 ? -1 : cityAt);
  const area = before.findLast(
    (part, i) =>
      // The first part is usually a street or building, not an area.
      (i > 0 || /^Tambon /i.test(part)) &&
      (!/district$/i.test(part) || /sub-district$/i.test(part)),
  );
  // A part with digits is more likely a street or unit than an area.
  if (!area || /\d/.test(area)) return "";
  return area.replace(/^Tambon /i, "").replace(/ Sub-district$/i, "");
}

export function directionsUrl(place: FoodLocation): string {
  const destination =
    place.lat != null && place.lng != null
      ? `${place.lat},${place.lng}`
      : `${place.name}, ${place.city}`;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
}

export function matches(place: FoodLocation, query: string): boolean {
  return [place.name, place.address, place.description, ...place.tags]
    .join(" ")
    .toLowerCase()
    .includes(query.trim().toLowerCase());
}
