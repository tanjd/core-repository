"use client";

import type { FoodLocation } from "@tanjd/food-maps-data";
import Link from "next/link";
import { useState } from "react";
import { cityColour } from "./city-colour";
import { matches } from "./place-info";
import { PlaceList } from "./place-list";
import { PlaceSheet } from "./place-sheet";
import { SearchBox } from "./search-box";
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
      <header className="mb-5">
        <p className="font-display text-4xl leading-none font-extrabold tracking-tight">
          Where are we
          <br />
          <span className="text-accent">eating?</span>
        </p>
        <p className="mt-2 text-muted">
          {places.filter((p) => !p.verdict).length} places left to try
        </p>
      </header>
      <div className="mb-7">
        <SearchBox
          label="Search all places"
          value={query}
          onChange={setQuery}
        />
      </div>

      {query.trim() ? (
        found.length ? (
          <PlaceList places={found.slice(0, 50)} onOpen={setOpen} showCity />
        ) : (
          <p className="py-8 text-center text-muted">No places match.</p>
        )
      ) : (
        [...groupByCountry(places)].map(([country, cities]) => (
          <section key={country} className="mb-8">
            <h2 className="mb-3 text-lg font-bold">{country}</h2>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {[...cities].map(([city, list]) => {
                const toTry = list.filter((p) => !p.verdict).length;
                return (
                  <li key={city}>
                    <Link
                      href={`/locations/${encodeURIComponent(country)}/${encodeURIComponent(city)}`}
                      className={`relative flex h-40 flex-col justify-between overflow-hidden rounded-3xl p-4 shadow-card transition-transform active:scale-95 sm:hover:-translate-y-1 ${cityColour(city)}`}
                    >
                      <span
                        aria-hidden="true"
                        className="absolute -right-2 -bottom-8 font-display text-[9rem] leading-none font-extrabold uppercase opacity-15"
                      >
                        {city[0]}
                      </span>
                      <span className="font-display text-2xl leading-tight font-bold capitalize">
                        {city}
                      </span>
                      <span>
                        <span className="block font-display text-3xl font-extrabold">
                          {toTry}
                        </span>
                        <span className="text-sm opacity-90">
                          to try of {list.length}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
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
