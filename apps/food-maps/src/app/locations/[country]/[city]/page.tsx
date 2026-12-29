import { ApiClient } from "@tanjd/food-maps-data";
import Link from "next/link";
import { cityColour } from "../../../../components/city-colour";
import { CityView } from "../../../../components/city-view";
import { BackIcon } from "../../../../components/icons";

interface PageProps {
  params: Promise<{
    country: string;
    city: string;
  }>;
}

export default async function CityPage({ params }: PageProps) {
  const { country, city } = await params;
  const decodedCity = decodeURIComponent(city);
  const locations = await new ApiClient().getLocationsByCity(
    decodeURIComponent(country),
    decodedCity,
  );

  return (
    <main>
      <header
        className={`mb-1 flex items-center gap-4 rounded-3xl p-4 ${cityColour(decodedCity)}`}
      >
        <Link
          href="/"
          aria-label="All cities"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-black/20"
        >
          <BackIcon />
        </Link>
        <div className="min-w-0">
          <h1 className="truncate text-3xl leading-tight font-extrabold capitalize">
            {decodedCity}
          </h1>
          <p className="text-sm opacity-90">{decodeURIComponent(country)}</p>
        </div>
      </header>
      <CityView places={locations} />
    </main>
  );
}
