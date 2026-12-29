import { neighbourhood } from "./place-info";

describe("neighbourhood", () => {
  it.each([
    [
      "2 Road, Tambon Chang Moi, Mueang Chiang Mai District, Chiang Mai 50300, Thailand",
      "Chang Moi",
    ],
    [
      "San Pa Koi Rd, Chang Moi Sub-district, Mueang Chiang Mai District, Chiang Mai 50000, Thailand",
      "Chang Moi",
    ],
    ["Mae Kuang Market, San Sai District, Chiang Mai 50210, Thailand", ""],
    ["", ""],
  ])("reads %s", (address, expected) => {
    expect(neighbourhood(address, "Chiang Mai")).toBe(expected);
  });
});
