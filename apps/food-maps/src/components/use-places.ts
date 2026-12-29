"use client";

import type { FoodLocation, PlaceUpdate } from "@tanjd/food-maps-data";
import { useState } from "react";
import { updatePlaceAction } from "./actions";

/** Places with edits shown at once, and the one open in the sheet. */
export function usePlaces(places: FoodLocation[]) {
  const [edits, setEdits] = useState<Record<string, PlaceUpdate>>({});
  const [openId, setOpenId] = useState<string>();
  const [error, setError] = useState<string>();

  const current = places.map((place) => ({ ...place, ...edits[place.id] }));

  async function save(id: string, update: PlaceUpdate) {
    const previous = edits[id];
    setError(undefined);
    setEdits((all) => ({ ...all, [id]: { ...all[id], ...update } }));
    const failure = await updatePlaceAction(id, update);
    if (failure) {
      setEdits((all) => ({ ...all, [id]: { ...previous } }));
      setError(failure);
    }
  }

  return {
    places: current,
    open: current.find((place) => place.id === openId),
    setOpen: (id?: string) => {
      setError(undefined);
      setOpenId(id);
    },
    error,
    save,
  };
}
