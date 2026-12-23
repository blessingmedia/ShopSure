import React from "react";
import { Alert } from "react-native";
import { fireEvent, render, screen, act } from "@testing-library/react-native";
import { StudioPromotions } from "../src/studio-promotions";
const mockRequest = jest.fn();
jest.mock("../src/live-shop", () => ({
  useLiveShop: () => ({
    requestWithSession: mockRequest,
    catalogue: { refresh: jest.fn() },
  }),
}));
jest.mock("../src/catalog", () => ({ IconAction: () => null }));
jest.mock("react-native-safe-area-context", () => ({
  SafeAreaView: require("react-native").View,
}));
const page = {
  revision: "a".repeat(64),
  max_selection: 300,
  products: [{ id: "one", name: "Top", price_minor: 2550 }],
};
afterEach(() => {
  jest.restoreAllMocks();
  mockRequest.mockReset();
});
it("sends the price revision and requires a new selection after a stale write", async () => {
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  const changed = jest.fn();
  mockRequest
    .mockResolvedValueOnce(page)
    .mockRejectedValueOnce({ code: "promotion_products_changed" })
    .mockResolvedValueOnce({ ...page, revision: "b".repeat(64) });
  await render(<StudioPromotions close={jest.fn()} changed={changed} />);
  await fireEvent.press(await screen.findByText("All published"));
  await fireEvent.press(screen.getByText(/Apply 5% off/));
  await act(async () => {
    alert.mock.calls[0][2]?.[1].onPress?.();
  });
  expect(mockRequest).toHaveBeenNthCalledWith(
    2,
    "/api/retailer/promotions",
    "PUT",
    { scope: "all", percent: 5, revision: page.revision },
  );
  expect(changed).not.toHaveBeenCalled();
  await fireEvent.press(await screen.findByText("Refresh prices"));
  expect(await screen.findByText("Select products")).toBeTruthy();
  expect(mockRequest).toHaveBeenCalledTimes(3);
});
it("blocks offers from an outdated service without a revision", async () => {
  mockRequest.mockResolvedValueOnce({ products: page.products });
  await render(<StudioPromotions close={jest.fn()} changed={jest.fn()} />);
  expect(await screen.findByText(/updated shop service/)).toBeTruthy();
  expect(screen.queryByText("All published")).toBeNull();
});
