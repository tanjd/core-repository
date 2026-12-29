import { areaForCity } from "./city-country-map";

describe("areaForCity", () => {
  it("matches filename cities regardless of case", () => {
    expect(areaForCity("chiang mai")).toEqual({
      city: "Chiang Mai",
      country: "Thailand",
    });
  });

  it("keeps the name of an unknown city", () => {
    expect(areaForCity("atlantis")).toEqual({
      city: "atlantis",
      country: "Unknown",
    });
  });
});
