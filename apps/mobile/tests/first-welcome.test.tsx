import React from "react";
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { router } from "expo-router";
import { Welcome } from "../src/first-welcome";
import { ShoppingSettings, takeShoppingRequest } from "../src/first-visit";
import Storage from "expo-sqlite/kv-store";
const mockShop = {
  guest: true,
  pilotRetailer: false,
  openSignIn: jest.fn(),
  requestWithSession: jest.fn(),
};
jest.mock("../src/live-shop", () => ({ useLiveShop: () => mockShop }));
jest.mock("../src/live-api", () => ({
  apiOrigin: "qa",
  liveRequest: async () => ({
    enabled: true,
    signupLocation: { country: "ZW", cities: ["Harare", "Bulawayo"] },
  }),
}));
jest.mock("expo-sqlite/kv-store", () => ({
  getItemSync: jest.fn(),
  setItemSync: jest.fn(),
  setItem: jest.fn(),
}));
jest.mock("expo-router", () => ({
  router: { replace: jest.fn() },
  Redirect: () => null,
}));
jest.mock("react-native-safe-area-context", () => ({
  SafeAreaView: require("react-native").View,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0 }),
}));
const press = async (name: string) =>
  fireEvent.press(await screen.findByRole("button", { name }));
beforeEach(() => {
  jest.clearAllMocks();
  mockShop.guest = true;
  mockShop.pilotRetailer = false;
  takeShoppingRequest();
});
it("keeps first launch unselected until a role tap and offers settings exactly once", async () => {
  await render(<Welcome />);
  expect(Storage.setItemSync).not.toHaveBeenCalled();
  await press("Shop as a customer");
  expect(router.replace).toHaveBeenCalledWith("/(tabs)");
  expect(takeShoppingRequest()).toBe(true);
  expect(takeShoppingRequest()).toBe(false);
});
it("routes seller signup through shared auth, then requires an affirmative server grant", async () => {
  const view = await render(<Welcome />);
  await press("Sell as a retailer");
  await press("Create an account");
  expect(mockShop.openSignIn).toHaveBeenCalledWith(
    expect.any(String),
    "signup",
  );
  expect(mockShop.requestWithSession).not.toHaveBeenCalled();
  mockShop.guest = false;
  mockShop.pilotRetailer = true;
  mockShop.requestWithSession.mockResolvedValue({ catalogue: false });
  await view.rerender(<Welcome />);
  await waitFor(() =>
    expect(router.replace).toHaveBeenCalledWith("/pilot-retailer"),
  );
  expect(router.replace).not.toHaveBeenCalledWith("/pilot-studio");
});
it("opens Studio only after checking access on the authenticated account", async () => {
  mockShop.guest = false;
  mockShop.pilotRetailer = true;
  mockShop.requestWithSession.mockResolvedValue({ catalogue: true });
  await render(<Welcome review />);
  await press("Sell as a retailer");
  await press("Continue as retailer");
  expect(mockShop.requestWithSession).toHaveBeenCalledWith(
    "/api/retailer/studio/access",
  );
  await waitFor(() =>
    expect(router.replace).toHaveBeenCalledWith("/pilot-studio"),
  );
});
it("offers manual city selection and leaves settings unchanged when skipped", async () => {
  const close = jest.fn();
  await render(<ShoppingSettings close={close} />);
  await press("Choose city (optional)");
  await press("Bulawayo");
  await press("Skip for now");
  expect(close).toHaveBeenCalledTimes(1);
  expect(Storage.setItem).not.toHaveBeenCalled();
});
