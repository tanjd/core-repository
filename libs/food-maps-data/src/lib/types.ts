export interface FoodLocation {
  id: string;
  name: string;
  description: string;
  googleMapsUrl: string;
  tags: string[];
  city: string;
  country: string;
  lastUpdated: Date;
  // Set on places read back from the API
  address?: string;
  lat?: number | null;
  lng?: number | null;
  removedFromList?: boolean;
  verdict?: Verdict;
}

export interface CsvUploadResult {
  added: number;
  updated: number;
  skipped: number;
  errors: string[];
}

export interface CityInfo {
  name: string;
  locationCount: number;
}

export interface LocationGroup {
  country: string;
  cities: CityInfo[];
  totalLocations: number;
}

export interface SavedList {
  id: string;
  url: string;
  title: string;
  city: string;
  country: string;
  refreshedAt: string;
  placeCount: number;
}

export interface ImportPreview {
  title: string;
  city: string;
  country: string;
  places: { name: string; address: string; status: "new" | "saved" }[];
}

export interface ImportResult extends CsvUploadResult {
  removed: number;
}

/** Empty until the place has been visited. */
export type Verdict = "" | "again" | "fine" | "skip";

export interface PlaceUpdate {
  verdict?: Verdict;
  description?: string;
  tags?: string[];
}
