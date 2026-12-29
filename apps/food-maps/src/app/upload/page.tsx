import { ApiClient, areaForCity, parseCsvContent } from "@tanjd/food-maps-data";
import path from "node:path";
import { readdir, readFile } from "node:fs/promises";

// Importing on request must not happen at build time.
export const dynamic = "force-dynamic";

async function processFiles() {
  try {
    const apiClient = new ApiClient();

    // Check if backend is available
    const isHealthy = await apiClient.healthCheck();
    if (!isHealthy) {
      throw new Error("Backend is not available");
    }

    const csvDir = path.join(process.cwd(), "../../data/food-maps");
    console.log("Reading CSV files from:", csvDir);

    const files = await readdir(csvDir);

    let totalAdded = 0;
    let totalUpdated = 0;
    let errors: string[] = [];

    console.log("Found files:", files);

    for (const file of files) {
      if (!file.endsWith(".csv")) continue;

      const content = await readFile(path.join(csvDir, file), "utf-8");
      // Handle both formats: "City (Food).csv" and "city-food.csv"
      const name = file
        .replace(/\s*\(Food\)\.csv$/, "") // Old format
        .replace(/-food\.csv$/, "") // New format
        .replace(/-/g, " "); // Convert dashes to spaces
      const { city, country } = areaForCity(name);

      try {
        const locations = parseCsvContent(content, city, country);
        const result = await apiClient.addLocations(locations);
        totalAdded += result.added;
        totalUpdated += result.updated;
        errors.push(...result.errors);
      } catch (error) {
        if (error instanceof Error) {
          errors.push(`Error processing ${file}: ${error.message}`);
        } else {
          errors.push(`Error processing ${file}: ${String(error)}`);
        }
      }
    }

    return { totalAdded, totalUpdated, errors };
  } catch (error) {
    console.error("Error in processFiles:", error);
    return {
      totalAdded: 0,
      totalUpdated: 0,
      errors: [
        `Failed to process files: ${
          error instanceof Error ? error.message : String(error)
        }`,
      ],
    };
  }
}

export default async function UploadPage() {
  const result = await processFiles();

  return (
    <main className="py-4">
      <h1 className="text-3xl font-bold mb-4">Upload Results</h1>

      <div className="bg-card rounded-2xl p-5">
        <div className="grid grid-cols-2 gap-4 mb-6">
          <div className="p-4 border border-line rounded-xl">
            <p className="text-lg font-medium text-muted">Added</p>
            <p className="text-3xl font-bold text-ink">{result.totalAdded}</p>
          </div>
          <div className="p-4 border border-line rounded-xl">
            <p className="text-lg font-medium text-muted">Updated</p>
            <p className="text-3xl font-bold text-ink">{result.totalUpdated}</p>
          </div>
        </div>

        {result.errors.length > 0 && (
          <div className="mt-6">
            <h2 className="text-xl font-semibold mb-3">Errors</h2>
            <ul className="space-y-2">
              {result.errors.map((error, i) => (
                <li
                  key={i}
                  className="text-accent border border-accent p-3 rounded-xl"
                >
                  {error}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </main>
  );
}
