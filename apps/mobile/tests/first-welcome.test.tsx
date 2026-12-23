import React from "react";
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { router, Redirect } from "expo-router";
import { Welcome } from "../src/first-welcome";
import ConnectedHome from "../app/(tabs)/index";
import { liveRequest } from "../src/live-api";
import { ShoppingSettings, takeShoppingRequest, rememberVisit, requestShoppingSettings } from "../src/first-visit";
import Storage from "expo-sqlite/kv-store";
const mockShop = {
  guest: true,
  profile: {value: {id: "one"}, refresh: jest.fn()},
  pilotRetailer: false,
  openSignIn: jest.fn(),
  requestWithSession: jest.fn(),
};
const mockMoney = {
  preference: "USD", stale: false, available: true, select: jest.fn(), refresh: jest.fn(),
};
jest.mock("../src/display-currency", () => ({ useDisplayCurrency: () => mockMoney }));
jest.mock("../src/live-screens", () => ({ LiveBrowse: () => <></> }));
jest.mock("../src/catalog", () => ({ Browse: () => null }));
jest.mock("../src/live-shop", () => ({ useLiveShop: () => mockShop }));
jest.mock("../src/live-api", () => ({
  apiOrigin: "qa",
  liveRequest: jest.fn(async () => ({
    enabled: true,
    signupLocation: { country: "ZW", cities: ["Harare", "Bulawayo"] },
  })),
}));
jest.mock("expo-sqlite/kv-store", () => ({
  getItemSync: jest.fn(),
  setItemSync: jest.fn(),
  setItem: jest.fn(),
}));
jest.mock("expo-router", () => ({
  router: { replace: jest.fn() },
  Redirect: jest.fn(() => null),
  useFocusEffect: (effect: () => void) => require("react").useEffect(effect, [effect]),
}));
jest.mock("react-native-safe-area-context", () => ({
  SafeAreaView: require("react-native").View,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0 }),
}));
const press = async (name: string) =>
  fireEvent.press(await screen.findByRole("button", { name }));
beforeEach(() => {
  jest.clearAllMocks();
  mockMoney.preference = "USD";
  mockMoney.stale = false;
  mockShop.profile.value.id = "one";
  mockShop.guest = true;
  const db = new Map<string,string>();
  jest.mocked(Storage.getItemSync).mockImplementation(key => db.get(key) ?? null);
  jest.mocked(Storage.setItemSync).mockImplementation((key, value) => {db.set(key, value);});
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
it("restores the saved seller only for the same account, and checks access again", async () => {
  mockShop.guest = false;
  mockShop.pilotRetailer = true;
  rememberVisit("retailer", "one");
  const view = await render(<ConnectedHome />);
  expect(jest.mocked(Redirect).mock.calls[0][0].href).toBe("/welcome?resume=seller");
  await view.unmount();
  mockShop.requestWithSession.mockResolvedValue({ catalogue: false });
  await render(<Welcome resume />);
  await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/pilot-retailer"));
  expect(router.replace).not.toHaveBeenCalledWith("/pilot-studio");
});
it("ignores guest and other accounts' seller choices on customer launch", async () => {
  mockShop.guest = false;
  mockShop.pilotRetailer = true;
  rememberVisit("retailer");
  rememberVisit("retailer", "other");
  await render(<ConnectedHome />);
  expect(Redirect).not.toHaveBeenCalled();
});
it("honours a deliberate shop choice from an approved seller", async () => {
  mockShop.guest = false;
  mockShop.pilotRetailer = true;
  rememberVisit("retailer", "one");
  requestShoppingSettings();
  await render(<ConnectedHome />);
  await press("Skip for now");
  expect(Redirect).not.toHaveBeenCalled();
  expect(Storage.setItemSync).toHaveBeenLastCalledWith(expect.stringContaining(".one.mode"), "shop");
});
it("retries missing live coverage without suggesting unconfirmed cities", async () => {
  jest.mocked(liveRequest).mockResolvedValueOnce({} as never)
    .mockResolvedValueOnce({ signupLocation: { country: "ZA", cities: ["Durban", "Durban "] } } as never);
  await render(<ShoppingSettings close={jest.fn()} />);
  await press("Retry");
  await press("Choose city (optional)");
  expect(screen.queryByText("Harare")).toBeNull();
  await press("Durban");
  await press("Start shopping");
  expect(Storage.setItem).toHaveBeenCalledWith(expect.any(String), "Durban");
  expect(mockMoney.select).not.toHaveBeenCalled();
});
it("does not overwrite a saved ZiG preference while rates are stale", async () => {
  mockMoney.stale = true;
  mockMoney.preference = "ZWG";
  await render(<ShoppingSettings close={jest.fn()} />);
  await press("Retry");
  expect(mockMoney.refresh).toHaveBeenCalledWith(true);
  await press("Start shopping");
  expect(mockMoney.select).not.toHaveBeenCalled();
});
it("blocks a newly selected ZiG preference if the rate expires", async () => {
  const close = jest.fn();
  const view = await render(<ShoppingSettings close={close} />);
  await press("ZiG");
  mockMoney.stale = true;
  await view.rerender(<ShoppingSettings close={close} />);
  expect(screen.getByRole("button", {name:"Start shopping"})).toBeDisabled();
  await press("USD");
  await press("Start shopping");
  expect(mockMoney.select).toHaveBeenCalledWith("USD");
  expect(close).toHaveBeenCalled();
});
