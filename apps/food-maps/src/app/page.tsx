import { ApiClient, FoodLocation } from "@tanjd/food-maps-data";
import { Home } from "../components/home";

// Data changes on import, so never prerender.
export const dynamic = "force-dynamic";

async function getPlaces(): Promise<FoodLocation[] | undefined> {
  try {
    return await new ApiClient().getAllPlaces();
  } catch (error) {
    console.error("Error loading places:", error);
  }
}

export default async function HomePage() {
  const places = await getPlaces();

  return (
    <main>
      <h1 className="sr-only">My Food Maps</h1>
      {!places ? (
        <p className="py-8 text-center text-muted">
          Cannot reach the Food Maps server. Is it running?
        </p>
      ) : places.length === 0 ? (
        <p className="py-8 text-center text-muted">
          No places yet. Tap “Add list” to bring in a Google Maps list.
        </p>
      ) : (
        <Home places={places} />
      )}
    </main>
  );
}
