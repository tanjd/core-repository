import { ApiClient } from "@tanjd/food-maps-data";
import Link from "next/link";
import { CityView } from "../../../../components/city-view";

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
      <h1 className="mb-4 flex items-center gap-2 text-3xl font-bold capitalize">
        <Link href="/" aria-label="All cities" className="px-1 text-muted">
          ‹
        </Link>
        {decodedCity}
      </h1>
      <CityView places={locations} />
    </main>
  );
}
