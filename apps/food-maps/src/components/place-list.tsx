import type { FoodLocation } from "@tanjd/food-maps-data";
import { neighbourhood, verdicts } from "./place-info";

export function PlaceList({
  places,
  onOpen,
  showCity = false,
}: {
  places: FoodLocation[];
  onOpen: (id: string) => void;
  showCity?: boolean;
}) {
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-2xl bg-card">
      {places.map((place) => {
        const verdict = verdicts.find((v) => v.value === place.verdict);
        const detail = [
          showCity ? place.city : neighbourhood(place.address, place.city),
          place.tags.join(", "),
          place.description && `“${place.description}”`,
        ]
          .filter(Boolean)
          .join(" · ");
        return (
          <li key={place.id}>
            <button
              type="button"
              onClick={() => onOpen(place.id)}
              className="flex w-full items-center gap-3 px-4 py-3 text-left"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-lg font-semibold">
                  {place.name}
                </span>
                {detail && (
                  <span className="block truncate text-sm text-muted">
                    {detail}
                  </span>
                )}
              </span>
              <span className="shrink-0 text-sm text-muted">
                {verdict ? `✓ ${verdict.label}` : "○"}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
