import {
  CsvUploadResult,
  FoodLocation,
  ImportPreview,
  ImportResult,
  LocationGroup,
  PlaceUpdate,
  SavedList,
} from "./types";

export class ApiClient {
  private baseUrl: string;

  constructor(
    baseUrl = process.env["FOOD_MAPS_API_URL"] || "http://localhost:8080",
  ) {
    this.baseUrl = baseUrl;
  }

  async getLocationsByCountry(): Promise<LocationGroup[]> {
    try {
      const response = await fetch(`${this.baseUrl}/api/locations/by-country`);
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      return await response.json();
    } catch (error) {
      console.error("Error fetching locations by country:", error);
      return [];
    }
  }

  async getLocationsByCity(
    countryName: string,
    cityName: string,
  ): Promise<FoodLocation[]> {
    try {
      const response = await fetch(
        `${this.baseUrl}/api/locations/by-city?country=${encodeURIComponent(countryName)}&city=${encodeURIComponent(cityName)}`,
      );
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      return await response.json();
    } catch (error) {
      console.error("Error fetching locations by city:", error);
      return [];
    }
  }

  async addLocations(locations: FoodLocation[]): Promise<CsvUploadResult> {
    try {
      const response = await fetch(`${this.baseUrl}/api/locations`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(locations),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error("Error adding locations:", error);
      return {
        added: 0,
        updated: 0,
        skipped: 0,
        errors: [error instanceof Error ? error.message : String(error)],
      };
    }
  }

  async healthCheck(): Promise<boolean> {
    try {
      const response = await fetch(`${this.baseUrl}/health`);
      return response.ok;
    } catch (error) {
      console.error("Health check failed:", error);
      return false;
    }
  }

  // The methods below throw, so that callers can show the reason.
  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    const response = await fetch(`${this.baseUrl}${path}`, {
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
      ...init,
    });
    if (!response.ok) {
      const problem = await response.json().catch(() => null);
      throw new Error(problem?.detail ?? `HTTP error ${response.status}`);
    }
    return await response.json();
  }

  private post<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>(path, {
      method: "POST",
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }

  getAllPlaces(): Promise<FoodLocation[]> {
    return this.request("/api/places");
  }

  async updatePlace(id: string, update: PlaceUpdate): Promise<void> {
    await this.request(`/api/places/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(update),
    });
  }

  getLists(): Promise<SavedList[]> {
    return this.request("/api/lists");
  }

  previewImport(url: string): Promise<ImportPreview> {
    return this.post("/api/imports/preview", { url });
  }

  importList(
    url: string,
    city: string,
    country: string,
  ): Promise<ImportResult> {
    return this.post("/api/imports", { url, city, country });
  }

  refreshList(id: string): Promise<ImportResult> {
    return this.post(`/api/lists/${encodeURIComponent(id)}/refresh`);
  }
}
