"use client";

import type { FoodLocation } from "@tanjd/food-maps-data";
import Link from "next/link";
import { useState } from "react";
import { matches } from "./place-info";
import { PlaceList } from "./place-list";
import { PlaceSheet } from "./place-sheet";
import { usePlaces } from "./use-places";

/** Countries and their cities, most recently touched first. */
function groupByCountry(places: FoodLocation[]) {
  const countries = new Map<string, Map<string, FoodLocation[]>>();
  // lastUpdated is an ISO string over the wire, so it sorts as text.
  const recent = [...places].sort((a, b) =>
    String(b.lastUpdated).localeCompare(String(a.lastUpdated)),
  );
  for (const place of recent) {
    const cities = countries.get(place.country) ?? new Map();
    countries.set(place.country, cities);
    cities.set(place.city, [...(cities.get(place.city) ?? []), place]);
  }
  return countries;
}

export function Home({ places: saved }: { places: FoodLocation[] }) {
  const { places, open, setOpen, save, error } = usePlaces(saved);
  const [query, setQuery] = useState("");
  const found = query.trim() ? places.filter((p) => matches(p, query)) : [];

  return (
    <>
      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        aria-label="Search all places"
        placeholder="Search all places"
        className="mb-5 w-full rounded-xl border border-line bg-card p-3"
      />

      {query.trim() ? (
        found.length ? (
          <PlaceList places={found.slice(0, 50)} onOpen={setOpen} showCity />
        ) : (
          <p className="py-8 text-center text-muted">No places match.</p>
        )
      ) : (
        [...groupByCountry(places)].map(([country, cities]) => (
          <section key={country} className="mb-6">
            <h2 className="mb-2 text-sm font-semibold tracking-wide text-muted uppercase">
              {country}
            </h2>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {[...cities].map(([city, list]) => (
                <li key={city}>
                  <Link
                    href={`/locations/${encodeURIComponent(country)}/${encodeURIComponent(city)}`}
                    className="flex h-full flex-col justify-between gap-4 rounded-2xl bg-card p-4"
                  >
                    <span className="text-xl font-bold capitalize">{city}</span>
                    <span className="text-sm text-muted">
                      <span className="font-semibold text-accent">
                        {list.filter((p) => !p.verdict).length} to try
                      </span>{" "}
                      of {list.length}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))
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
