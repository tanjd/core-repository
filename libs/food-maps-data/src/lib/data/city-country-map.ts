export const cityToCountry: Record<string, string> = {
  // Asia
  Tokyo: "Japan",
  Osaka: "Japan",
  Kyoto: "Japan",
  Hiroshima: "Japan",
  Kanazawa: "Japan",
  Nara: "Japan",
  Uji: "Japan",
  Ise: "Japan",
  "Hong Kong": "Hong Kong",
  BKK: "Thailand",
  Hanoi: "Vietnam",
  Saigon: "Vietnam",
  KL: "Malaysia",
  Ipoh: "Malaysia",

  Bangkok: "Thailand",
  "Chiang Mai": "Thailand",
  Singapore: "Singapore",
  Penang: "Malaysia",
  Malacca: "Malaysia",
  "Johor Bahru": "Malaysia",
  "Kuala Lumpur": "Malaysia",
  Hongkong: "Hong Kong",

  // Europe
  London: "United Kingdom",
  Barcelona: "Spain",
  Madrid: "Spain",
  "San Sebastian": "Spain",
  Bilbao: "Spain",
  Valencia: "Spain",
  Seville: "Spain",
  Cordoba: "Spain",
  Berlin: "Germany",
  Munich: "Germany",
  Nuremberg: "Germany",
  Florence: "Italy",
  Milan: "Italy",
  "Spezia + Cinque Terre": "Italy",
  "Spezia Cinque Terre": "Italy",
  Split: "Croatia",
  Dubrovnik: "Croatia",
  Zagreb: "Croatia",
  Zadar: "Croatia",
  "Mali Ston": "Croatia",

  // Australia
  Melbourne: "Australia",
  Perth: "Australia",
  Ballarat: "Australia",
  "Great Ocean Route": "Australia",

  // Routes
  "Romantic Road": "Germany",
};

/** City and country for a name taken from a filename, ignoring case. */
export function areaForCity(name: string): { city: string; country: string } {
  const match = Object.entries(cityToCountry).find(
    ([city]) => city.toLowerCase() === name.toLowerCase(),
  );
  return match
    ? { city: match[0], country: match[1] }
    : { city: name, country: "Unknown" };
}
