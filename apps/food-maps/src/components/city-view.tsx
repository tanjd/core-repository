"use client";

import type { FoodLocation } from "@tanjd/food-maps-data";
import dynamic from "next/dynamic";
import { useState } from "react";
import { matches } from "./place-info";
import { PlaceList } from "./place-list";
import { PlaceSheet } from "./place-sheet";
import { usePlaces } from "./use-places";

const MapView = dynamic(() => import("./map-view"), { ssr: false });

const chip = (on: boolean) =>
  `shrink-0 rounded-full border px-4 py-2 text-sm ${on ? "border-ink bg-ink text-page" : "border-line bg-card"}`;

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
      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        aria-label="Search this city"
        placeholder="Search this city"
        className="mb-3 w-full rounded-xl border border-line bg-card p-3"
      />

      <div className="mb-3 flex rounded-xl bg-line p-1">
        {(["list", "map"] as const).map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={view === name}
            onClick={() => setView(name)}
            className={`flex-1 rounded-lg py-2 capitalize ${view === name ? "bg-card font-semibold" : ""}`}
          >
            {name}
          </button>
        ))}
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
