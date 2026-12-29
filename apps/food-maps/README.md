# Food Maps

A web application for managing and viewing your saved food locations from Google Maps.

## Features

- View food locations grouped by country and city
- Search and filter places, and see them on a map (OpenStreetMap tiles)
- Mark places visited (Again, Fine or Skip) and add notes and tags
- Import Google Maps lists by share link, and refresh them later
- Import CSV files exported from Google Maps
- Automatic deduplication of locations
- Tags and descriptions support
- Direct links to Google Maps

## Getting Started

1. Clone the repository
2. Install dependencies: `pnpm install`
3. Start the development server: `pnpm nx serve food-maps`

The app will be available at http://localhost:3000.

## Data Structure

The app uses a SQLite database to store all locations, providing better data integrity and relationships between locations, cities, countries, and tags. The database file is automatically created when you first import data.

### Location Data Model

```typescript
interface FoodLocation {
  id: string; // Unique identifier
  name: string; // Place name
  description: string; // Notes/description
  googleMapsUrl: string; // Google Maps link
  tags: string[]; // Categories/labels
  city: string; // City name
  country: string; // Country name
  lastUpdated: Date; // Last modification date
}
```

## Running

Start the API and the web app together with `pnpm nx dev food-maps`. The web app
reaches the API at `FOOD_MAPS_API_URL` (default `http://localhost:8080`).
The API's database path is set with `SERVICE_DB_PATH` or `--db-path`.

Neither has a login, so keep both on a private network.

## Importing by share link

1. In Google Maps, share a list and turn on link sharing
2. Open `/import`, paste the link and preview it
3. Check the city and country, then import

**Refresh** fetches the list again. Places removed from the list are flagged,
not deleted. This relies on an undocumented Google endpoint, so it can break
without notice. Lists of 500 or more places are not supported.

## Importing Takeout CSV files

### CSV File Requirements

1. Files must be named in one of these formats:

   - Google Takeout format: `city-name-food.csv`
   - Legacy format: `City Name (Food).csv`

   Examples:

   - `tokyo-food.csv`, `london-food.csv` (preferred)
   - `Tokyo (Food).csv`, `London (Food).csv` (legacy)

   The city name (with dashes converted to spaces) must match one of the supported cities in `scripts/city-country-map.ts`

2. CSV Structure:

   ```csv
   Title,Note,URL,Tags,Comment
   "Restaurant Name","Description","https://maps.google.com/...","tag1,tag2",""
   ```

   - Title: Name of the location
   - Note: Description or notes (optional)
   - URL: Google Maps URL
   - Tags: Comma-separated list of tags (optional)
   - Comment: Additional comments (optional)

### Import Process

1. Export your Google Maps lists using Google Takeout
2. Place the exported CSV files in the `/workspace/Takeout/saved/` directory
3. Run the import script or visit `/upload` in the app
4. The app will:
   - Copy new or modified files to `/data/food-maps/`
   - Parse each CSV file
   - Extract city/country information from filenames
   - Generate unique IDs to prevent duplicates
   - Store locations in SQLite with proper relationships
   - Show import results including any errors

### Handling Import Errors

Common issues and solutions:

1. **"Invalid Record Length" Error**

   - Cause: CSV file has inconsistent column counts
   - Fix: Ensure all rows have the same number of columns
   - Common issues:
     - Extra commas in fields (use quotes)
     - Missing fields (add empty quotes)
     - Line breaks in fields (use quotes)

2. **"Unknown City" Warning**

   - Cause: City name not found in `city-country-map.ts`
   - Fix: Add the city-country mapping to `scripts/city-country-map.ts`

3. **"Failed to parse CSV" Error**
   - Cause: Malformed CSV content
   - Fix:
     - Check for proper CSV formatting
     - Ensure UTF-8 encoding
     - Remove any BOM markers

## Project Structure

```
food-maps/
├── src/
│   ├── app/
│   │   ├── page.tsx              # Homepage (country/city list)
│   │   ├── upload/
│   │   │   └── page.tsx          # CSV upload page
│   │   └── locations/
│   │       └── [country]/
│   │           └── [city]/
│   │               └── page.tsx   # City details page
│   └── scripts/
│       ├── init-data.ts          # Data initialization script
│       └── city-country-map.ts   # City to country mappings
```

## Adding New Cities

To add support for a new city:

1. Open `scripts/city-country-map.ts`
2. Add your city-country mapping:
   ```typescript
   export const cityToCountry: Record<string, string> = {
     // ... existing mappings ...
     "New City": "Country Name",
   };
   ```
3. Ensure your CSV filename matches the city name exactly:
   - For Google Takeout format: `city-name-food.csv` (use dashes for spaces)
   - For legacy format: `City Name (Food).csv`

## Development

- Built with Next.js 15
- Uses Nx for monorepo management
- Tailwind CSS for styling
- TypeScript for type safety

### Available Scripts

- `pnpm nx serve food-maps` - Start development server
- `pnpm nx build food-maps` - Build for production
- `pnpm nx lint food-maps` - Run linting
- `pnpm nx test food-maps` - Run tests
