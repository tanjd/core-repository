"use client";

import type { FoodLocation } from "@tanjd/food-maps-data";
import dynamic from "next/dynamic";
import { useState } from "react";
import { matches } from "./place-info";
import { PlaceList } from "./place-list";
import { PlaceSheet } from "./place-sheet";
import { SearchBox } from "./search-box";
import { usePlaces } from "./use-places";

const MapView = dynamic(() => import("./map-view"), { ssr: false });

const chip = (on: boolean) =>
  `shrink-0 rounded-full border px-4 py-2 text-sm font-medium transition-colors ${on ? "border-ink bg-ink text-page" : "border-line bg-card"}`;

export function CityView({ places: saved }: { places: FoodLocation[] }) {
  const { places, open, setOpen, save, error } = usePlaces(saved);
  const [view, setView] = useState<"list" | "map">("list");
  const [status, setStatus] = useState<"all" | "try" | "been">("all");
  const [tag, setTag] = useState<string>();
  const [query, setQuery] = useState("");

  const tags = [...new Set(places.flatMap((p) => p.tags))].sort();
  // A tag can disappear while it is the filter.
  const activeTag = tag && tags.includes(tag) ? tag : undefined;
  const been = places.filter((p) => p.verdict).length;
  const shown = places.filter(
    (p) =>
      (status === "all" || (status === "been") === Boolean(p.verdict)) &&
      (!activeTag || p.tags.includes(activeTag)) &&
      matches(p, query),
  );

  return (
    <>
      <div className="sticky top-0 z-10 -mx-5 mb-3 space-y-3 bg-page/90 px-5 py-3 backdrop-blur">
        <SearchBox label="Search this city" value={query} onChange={setQuery} />
        <div className="flex rounded-full bg-line p-1">
          {(["list", "map"] as const).map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={view === name}
              onClick={() => setView(name)}
              className={`flex-1 rounded-full py-2 font-medium capitalize transition-colors ${view === name ? "bg-card shadow-card" : "text-muted"}`}
            >
              {name}
            </button>
          ))}
        </div>
      </div>

      <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
        {(
          [
            ["all", `All ${places.length}`],
            ["try", `To try ${places.length - been}`],
            ["been", `Been ${been}`],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={status === value}
            onClick={() => setStatus(value)}
            className={chip(status === value)}
          >
            {label}
          </button>
        ))}
        {tags.map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={activeTag === name}
            onClick={() => setTag(activeTag === name ? undefined : name)}
            className={chip(activeTag === name)}
          >
            {name}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <p className="py-8 text-center text-muted">No places match.</p>
      ) : view === "list" ? (
        <PlaceList places={shown} onOpen={setOpen} />
      ) : (
        <MapView places={shown} onOpen={setOpen} />
      )}

      {open && (
        <PlaceSheet
          key={open.id}
          place={open}
          error={error}
          onSave={(update) => save(open.id, update)}
          onClose={() => setOpen(undefined)}
        />
      )}
    </>
  );
}
