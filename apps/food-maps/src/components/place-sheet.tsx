"use client";

import type { FoodLocation, PlaceUpdate } from "@tanjd/food-maps-data";
import { DirectionsIcon, PinIcon } from "./icons";
import { directionsUrl, verdicts } from "./place-info";
import { Sheet } from "./sheet";

const field = "mt-1 w-full rounded-2xl border border-line bg-page p-4";
const action =
  "flex flex-1 items-center justify-center gap-2 rounded-full px-3 py-4 font-semibold whitespace-nowrap";

export function PlaceSheet({
  place,
  error,
  onSave,
  onClose,
}: {
  place: FoodLocation;
  error?: string;
  onSave: (update: PlaceUpdate) => void;
  onClose: () => void;
}) {
  return (
    <Sheet title={place.name} onClose={onClose}>
      {place.removedFromList && (
        <p className="mb-2 text-sm text-accent">
          No longer on your Google Maps list
        </p>
      )}
      <p className="mb-4 text-muted">
        {place.address || `${place.city}, ${place.country}`}
      </p>

      <div className="mb-4 flex gap-2">
        <a
          href={directionsUrl(place)}
          target="_blank"
          rel="noopener noreferrer"
          className={`${action} bg-accent text-page`}
        >
          <DirectionsIcon />
          Directions
        </a>
        <a
          href={place.googleMapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={`${action} border border-line`}
        >
          <PinIcon />
          Open in Maps
        </a>
      </div>

      <fieldset className="mb-4">
        <legend className="mb-1 text-sm text-muted">Been here?</legend>
        <div className="flex gap-1 rounded-full bg-page p-1">
          {verdicts.map(({ value, label }) => {
            const chosen = place.verdict === value;
            return (
              <button
                key={value}
                type="button"
                aria-pressed={chosen}
                // Tapping the chosen one again marks the place as not visited.
                onClick={() => onSave({ verdict: chosen ? "" : value })}
                className={`flex-1 rounded-full py-3 font-medium transition-colors ${chosen ? "bg-ink text-page" : ""}`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </fieldset>

      <label className="mb-3 block text-sm text-muted">
        Note
        <textarea
          key={place.id}
          rows={3}
          maxLength={2000}
          defaultValue={place.description}
          placeholder="What to order, when to go"
          onBlur={(event) => {
            const description = event.target.value.trim();
            if (description !== place.description) onSave({ description });
          }}
          className={`${field} text-base text-ink`}
        />
      </label>

      <label className="block text-sm text-muted">
        Tags, separated by commas
        <input
          key={place.id}
          defaultValue={place.tags.join(", ")}
          placeholder="noodles, breakfast"
          onBlur={(event) => {
            const tags = [
              ...new Set(
                event.target.value
                  .split(",")
                  .map((tag) => tag.trim().toLowerCase())
                  .filter(Boolean),
              ),
            ];
            if (tags.join() !== place.tags.join()) onSave({ tags });
          }}
          className={`${field} text-base text-ink`}
        />
      </label>

      {error && (
        <p role="alert" className="mt-3 text-accent">
          Not saved: {error}
        </p>
      )}
    </Sheet>
  );
}
