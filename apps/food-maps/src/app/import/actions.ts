"use server";

// No login: the app is meant for a private network. Add authentication here
// and on the API before exposing either to the internet.
import { ApiClient, ImportPreview, ImportResult } from "@tanjd/food-maps-data";
import { revalidatePath } from "next/cache";

export interface ImportState {
  url?: string;
  preview?: ImportPreview;
  result?: ImportResult;
  /** Where the imported places are shown. */
  href?: string;
  error?: string;
}

const message = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

export async function importAction(
  previous: ImportState,
  form: FormData,
): Promise<ImportState> {
  const api = new ApiClient();
  const field = (name: string) => String(form.get(name) ?? "").trim();
  const url = field("url");

  try {
    if (field("intent") === "preview") {
      return { url, preview: await api.previewImport(url) };
    }
    const city = field("city");
    const country = field("country");
    const result = await api.importList(url, city, country);
    revalidatePath("/", "layout");
    const href = `/locations/${encodeURIComponent(country)}/${encodeURIComponent(city)}`;
    return { result, href };
  } catch (error) {
    return { ...previous, result: undefined, error: message(error) };
  }
}

export async function refreshAction(
  _previous: ImportState,
  form: FormData,
): Promise<ImportState> {
  try {
    const result = await new ApiClient().refreshList(String(form.get("id")));
    revalidatePath("/", "layout");
    return { result };
  } catch (error) {
    return { error: message(error) };
  }
}
