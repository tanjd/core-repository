import type { FoodLocation } from "@tanjd/food-maps-data";
import { CheckIcon } from "./icons";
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
    <ul className="space-y-2">
      {places.map((place) => {
        const verdict = verdicts.find((v) => v.value === place.verdict);
        const area = showCity
          ? place.city
          : neighbourhood(place.address, place.city);
        return (
          <li key={place.id}>
            <button
              type="button"
              onClick={() => onOpen(place.id)}
              className="flex w-full items-center gap-4 rounded-2xl bg-card p-3 text-left shadow-card transition-transform active:scale-[0.98]"
            >
              <span
                aria-hidden="true"
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl font-display text-xl font-bold ${verdict ? "bg-ink text-page" : "bg-accent/10 text-accent"}`}
              >
                {verdict ? <CheckIcon /> : place.name.charAt(0).toUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-display text-lg leading-snug font-bold">
                  {place.name}
                </span>
                {(area || place.tags.length > 0) && (
                  <span className="block truncate text-sm text-muted">
                    {[area, ...place.tags.map((tag) => `#${tag}`)]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                )}
                {place.description && (
                  <span className="block truncate text-sm italic">
                    “{place.description}”
                  </span>
                )}
              </span>
              {verdict && (
                <span className="shrink-0 rounded-full border border-line px-3 py-1 text-xs font-semibold">
                  {verdict.label}
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
