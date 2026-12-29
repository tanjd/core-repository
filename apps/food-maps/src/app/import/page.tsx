import { ApiClient, SavedList } from "@tanjd/food-maps-data";
import { RefreshButton } from "./refresh-button";

export const dynamic = "force-dynamic";

async function getLists(): Promise<SavedList[]> {
  try {
    return await new ApiClient().getLists();
  } catch (error) {
    console.error("Error loading lists:", error);
    return [];
  }
}

export default async function ListsPage() {
  const lists = await getLists();

  return (
    <main>
      <h1 className="mb-4 text-4xl font-extrabold">Manage lists</h1>
      {lists.length === 0 ? (
        <p className="text-muted">No lists yet. Tap “Add list” to add one.</p>
      ) : (
        <ul className="space-y-3">
          {lists.map((list) => (
            <li key={list.id} className="rounded-3xl bg-card p-5 shadow-card">
              <p className="font-semibold">{list.title}</p>
              <p className="mb-2 text-sm text-muted">
                {list.city}, {list.country} · {list.placeCount} places
              </p>
              <RefreshButton id={list.id} />
            </li>
          ))}
        </ul>
      )}
      <p className="mt-8 text-sm text-muted">
        Have Takeout CSV files?{" "}
        <a href="/upload" className="underline">
          Import them
        </a>
        .
      </p>
    </main>
  );
}
