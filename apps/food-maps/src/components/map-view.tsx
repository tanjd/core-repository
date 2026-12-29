"use client";

import type { FoodLocation } from "@tanjd/food-maps-data";
import type { LayerGroup, Map } from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useEffectEvent, useRef, useState } from "react";

export default function MapView({
  places,
  onOpen,
}: {
  places: FoodLocation[];
  onOpen: (id: string) => void;
}) {
  const element = useRef<HTMLDivElement>(null);
  const [leaflet, setLeaflet] = useState<{
    L: typeof import("leaflet");
    map: Map;
    pins: LayerGroup;
  }>();
  const open = useEffectEvent(onOpen);
  const pinned = places.filter((p) => p.lat != null && p.lng != null);
  // Refit only when the set of pins changes, not when a place is edited.
  const bounds = pinned.map((p) => `${p.lat},${p.lng}`).join(";");

  useEffect(() => {
    let map: Map | undefined;
    let cancelled = false;
    // Leaflet touches `window` on import, so load it in the browser only.
    import("leaflet").then((L) => {
      if (cancelled || !element.current) return;
      map = L.map(element.current).setView([0, 0], 2);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors",
        maxZoom: 19,
      }).addTo(map);
      setLeaflet({ L, map, pins: L.layerGroup().addTo(map) });
    });
    return () => {
      cancelled = true;
      map?.remove();
      setLeaflet(undefined);
    };
  }, []);

  useEffect(() => {
    if (!leaflet || !bounds) return;
    const points = bounds
      .split(";")
      .map((point) => point.split(",").map(Number) as [number, number]);
    leaflet.map.fitBounds(points, { padding: [30, 30], maxZoom: 16 });
  }, [leaflet, bounds]);

  useEffect(() => {
    if (!leaflet) return;
    leaflet.pins.clearLayers();
    for (const place of places) {
      if (place.lat == null || place.lng == null) continue;
      // Text, not HTML: names come from outside.
      const label = document.createElement("span");
      label.textContent = place.name;
      leaflet.L.circleMarker([place.lat, place.lng], {
        radius: 10,
        weight: 2,
        color: "#fff",
        fillColor: place.verdict ? "#6b625b" : "#c8321b",
        fillOpacity: 1,
      })
        .bindTooltip(label)
        .on("click", () => open(place.id))
        .addTo(leaflet.pins);
    }
  }, [leaflet, places]);

  const missing = places.length - pinned.length;
  return (
    <>
      <div
        ref={element}
        className="isolate h-[65dvh] overflow-hidden rounded-3xl shadow-card"
      />
      <p className="mt-2 text-sm text-muted">
        Red: to try. Grey: been.
        {missing > 0 &&
          ` ${missing} ${missing === 1 ? "place is" : "places are"} not on the map.`}
      </p>
    </>
  );
}
