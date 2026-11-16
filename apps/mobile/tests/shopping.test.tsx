import React from "react";
import {
  render,
  screen,
  fireEvent,
  waitFor,
} from "@testing-library/react-native";
import ProductDetail from "../app/product/[id]";
import { Auth } from "../src/auth";
import { Scanner } from "../src/scanner";
import { Notifications } from "../src/profile";
import { CollectEmployeePanel } from "../src/collect-profile";
import { CollectWorkspace } from "../src/collect";
import { Listing } from "../src/studio";
import { nativeSeed, switchProfile } from "@shopsure/core/demo/native.js";
let mockState: any;
let mockParams: Record<string, string> = { id: "tailored-blazer" };
const mockMutate = jest.fn(async (fn: any) => {
  mockState = fn(mockState);
  return mockState;
});
jest.mock("../src/state", () => ({
  useDemo: () => ({
    state: mockState,
    mutate: mockMutate,
    busy: false,
    reload: jest.fn(),
  }),
  context: () => ({ now: 1800000000000, id: () => "demo-id" }),
}));
jest.mock("expo-router", () => ({
  router: {
    push: jest.fn(),
    back: jest.fn(),
    canGoBack: () => true,
    replace: jest.fn(),
  },
  useLocalSearchParams: () => mockParams,
}));
jest.mock("expo-image", () => ({ Image: require("react-native").View }));
jest.mock("react-native-safe-area-context", () => ({
  SafeAreaView: require("react-native").View,
}));
jest.mock("expo-camera", () => ({
  CameraView: require("react-native").View,
  useCameraPermissions: () => [
    { granted: false, canAskAgain: true },
    jest.fn(),
  ],
}));
jest.mock("expo-image-picker", () => ({
  requestMediaLibraryPermissionsAsync: jest.fn(async () => ({ granted: true })),
  launchImageLibraryAsync: jest.fn(async () => ({
    canceled: false,
    assets: [{ uri: "file:///fixture.jpg" }],
  })),
}));
jest.mock("expo-file-system", () => ({
  Paths: { document: "file:///documents" },
  File: class {
    uri = "file:///documents/fixture.jpg";
    copy() {}
  },
}));
beforeEach(() => {
  mockState = nativeSeed(1800000000000);
  mockParams = { id: "tailored-blazer" };
  mockMutate.mockClear();
});
test("native product rejects an absent size, then adds the exact selected variant", async () => {
  await render(<ProductDetail />);
  await fireEvent.press(screen.getByText("Add to Bag"));
  await screen.findByText("Choose a size before adding to your bag.");
  expect(mockState.baskets.guest).toHaveLength(0);
  await fireEvent.press(screen.getByText("S"));
  await fireEvent.press(screen.getByText("Emerald"));
  await fireEvent.press(screen.getByText("Add to Bag"));
  await screen.findByText("Saved to your bag.");
  expect(mockState.baskets.guest[0]).toMatchObject({
    size: "S",
    color: "Emerald",
    qty: 1,
  });
});
test("provider buttons explain unavailable integrations without signing in", async () => {
  await render(<Auth />);
  await fireEvent.press(screen.getByText("Continue with Google"));
  await screen.findByText(/Google is not connected yet/);
  expect(mockMutate).not.toHaveBeenCalled();
  expect(mockState.session).toBeNull();
  await fireEvent.press(screen.getByText("Continue with Apple"));
  await screen.findByText(/Apple is not connected yet/);
  expect(mockMutate).not.toHaveBeenCalled();
});
test("scanner supports manual credentials while camera permission is denied", async () => {
  const code = jest.fn(async () => {});
  await render(<Scanner purpose="Incoming parcel credential" onCode={code} />);
  await fireEvent.changeText(
    screen.getByLabelText("Manual credential"),
    "INCOMING-demo",
  );
  await fireEvent.press(screen.getByText("Verify manual code"));
  await waitFor(() => expect(code).toHaveBeenCalledWith("INCOMING-demo"));
});
test("scanner rejects a bad code visibly and permits an explicit retry", async () => {
  const code = jest
    .fn()
    .mockRejectedValueOnce(Error("Wrong credential type"))
    .mockResolvedValueOnce(undefined);
  await render(
    <Scanner purpose="Customer collection credential" onCode={code} />,
  );
  await fireEvent.changeText(
    screen.getByLabelText("Manual credential"),
    "wrong",
  );
  await fireEvent.press(screen.getByText("Verify manual code"));
  await screen.findByText("Wrong credential type");
  await fireEvent.changeText(
    screen.getByLabelText("Manual credential"),
    "right",
  );
  await fireEvent.press(screen.getByText("Verify manual code"));
  await waitFor(() => expect(code).toHaveBeenLastCalledWith("right"));
});
test("guest notifications never expose retailer-only seed notifications", async () => {
  await render(<Notifications />);
  expect(screen.getByText("You're all caught up")).toBeTruthy();
  expect(screen.queryByText("Your store is approved")).toBeNull();
});
test("native staff profile validates personal fields without changing assignment", async () => {
  mockState = switchProfile(mockState, "pickup-demo", true);
  await render(<CollectEmployeePanel onParcel={jest.fn()} />);
  await fireEvent.changeText(
    screen.getByLabelText("Staff email (optional)"),
    "invalid-email",
  );
  await fireEvent.press(screen.getByText("Save personal profile"));
  await screen.findByText("Enter a valid email address.");
  expect(mockState.session.centreId).toBe("gweru");
  expect(mockState.collectEmployeeProfiles).toBeUndefined();
});
test("expired collection verification returns staff to credential scanning", async () => {
  mockState = switchProfile(mockState, "pickup-demo", true);
  mockState.parcels = [
    {
      parcelId: "QA-PARCEL",
      centreId: "gweru",
      collectStatus: "READY",
      custody: "CENTRE",
      shelf: "A-01",
      packageCount: 1,
      orderId: "QA-ORDER",
    },
  ];
  mockState.collectVerifications["pickup-demo"] = {
    parcelId: "QA-PARCEL",
    expiresAt: 1799999999999,
  };
  await render(<CollectWorkspace />);
  await fireEvent.press(screen.getByText("Parcel details"));
  expect(screen.getByLabelText("Customer collection code")).toBeTruthy();
  expect(screen.queryByText("Confirm physical release")).toBeNull();
});
test("retailer draft and review submission retain one listing and stable variant SKUs", async () => {
  mockState = switchProfile(mockState, "retailer-demo", true);
  mockParams = {};
  await render(<Listing />);
  await fireEvent.changeText(
    screen.getByLabelText("Product name"),
    "Acceptance listing",
  );
  await fireEvent.changeText(screen.getByLabelText("Price in USD"), "12.50");
  await fireEvent.changeText(
    screen.getByLabelText("Description"),
    "A local demo listing for acceptance.",
  );
  await fireEvent.press(screen.getByText("Configure variants"));
  await fireEvent.press(screen.getByText("Add product photographs"));
  await screen.findByText("Remove photo 1");
  await fireEvent.press(screen.getByText("Save draft"));
  await screen.findByText("Draft saved.");
  const listing = mockState.catalog.find(
      (p: any) => p.name === "Acceptance listing",
    ),
    sku = listing.variants[0].sku;
  await fireEvent.press(screen.getByText("Submit for review"));
  await screen.findByText(
    "Submitted for ShopSure review. Publication requires approval.",
  );
  const saved = mockState.catalog.filter(
    (p: any) => p.name === "Acceptance listing",
  );
  expect(saved).toHaveLength(1);
  expect(saved[0].variants[0].sku).toBe(sku);
  expect(saved[0].status).toBe("Submitted for Review");
  expect(saved[0].priceCents).toBe(1250);
});
