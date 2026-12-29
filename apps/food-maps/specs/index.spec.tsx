import { render, screen } from "@testing-library/react";
import HomePage from "../src/app/page";

// Server actions cannot run under Jest.
jest.mock("../src/components/actions", () => ({}));

// Mock ApiClient
jest.mock("@tanjd/food-maps-data", () => ({
  ApiClient: jest.fn().mockImplementation(() => ({
    healthCheck: jest.fn().mockResolvedValue(true),
    getAllPlaces: jest.fn().mockResolvedValue([]),
  })),
}));

describe("HomePage", () => {
  it("should render successfully", async () => {
    const { baseElement } = render(await HomePage());
    expect(baseElement).toBeTruthy();
  });
});
