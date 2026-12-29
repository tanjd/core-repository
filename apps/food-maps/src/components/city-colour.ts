const colours = [
  "bg-chilli text-white",
  "bg-pandan text-white",
  "bg-turmeric text-[#1d1612]",
  "bg-indigo text-white",
  "bg-plum text-white",
];

/** The same city always gets the same colour. */
export function cityColour(city: string): string {
  let hash = 0;
  for (const char of city.toLowerCase()) {
    hash = (hash * 31 + char.charCodeAt(0)) % 9973;
  }
  return colours[hash % colours.length] as string;
}
