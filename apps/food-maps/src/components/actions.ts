"use server";

import { ApiClient, PlaceUpdate } from "@tanjd/food-maps-data";
import { revalidatePath } from "next/cache";

/** Returns an error message, or nothing on success. */
export async function updatePlaceAction(
  id: string,
  update: PlaceUpdate,
): Promise<string | undefined> {
  try {
    await new ApiClient().updatePlace(id, update);
    revalidatePath("/", "layout");
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}
