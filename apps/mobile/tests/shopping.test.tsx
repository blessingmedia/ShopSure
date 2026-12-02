import React from "react";
jest.mock("../src/live-api", () => ({ apiOrigin: undefined }));
import { AccessibilityInfo, Alert } from "react-native";
import { CustomerNavigation } from "../src/customer-navigation";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  act,
} from "@testing-library/react-native";
import ProductDetail from "../app/product/[id]";
import Onboarding from "../app/index";
import { Auth } from "../src/auth";
import { Scanner } from "../src/scanner";
import { Notifications, Preferences } from "../src/profile";
import TryOn from "../app/try-on";
import Look from "../app/look";
import { tryOnPreviewService } from "../src/try-on-service";
import { CollectEmployeePanel } from "../src/collect-profile";
import { CollectWorkspace } from "../src/collect";
import { CourierWorkspace } from "../src/courier";
import * as CourierDomain from "@shopsure/core/domain/courier.js";
import * as CollectDomain from "@shopsure/core/domain/collect.js";
import { Listing, Studio } from "../src/studio";
import { StockEditor } from "../src/studio-stock";
import {
  StoreSettings,
  StudioCollectionEditor,
  StudioStore,
} from "../src/studio-store";
import {
  StudioOrders,
  StudioOrderDetail,
  StudioPickupDetail,
} from "../src/studio-orders";
import { Bag, Checkout, Orders } from "../src/shopping";
import { Browse, ProductTile } from "../src/catalog";
import { CurrencySwitch } from "../src/currency";
import { File } from "expo-file-system";
import { router } from "expo-router";
import { hashSync } from "bcryptjs";
import { nativeSeed, switchProfile } from "@shopsure/core/demo/native.js";
let mockState: any;
let mockParams: Record<string, string> = { id: "tailored-blazer" };
const mockMutate = jest.fn(async (fn: any) => {
  mockState = fn(mockState);
  return mockState;
});
jest.mock("../src/state", () => ({
  useOptionalDemo: () => ({ state: mockState }),
  useDemo: () => ({
    state: mockState,
    mutate: mockMutate,
    busy: false,
    reload: jest.fn(),
  }),
  context: () => ({ now: 1800000000000, id: () => "demo-id" }),
}));
jest.mock("expo-router", () => ({
  Redirect: () => null,
  router: {
    push: jest.fn(),
    back: jest.fn(),
    canGoBack: () => true,
    replace: jest.fn(),
    dismissTo: jest.fn(),
    navigate: jest.fn(),
  },
  useLocalSearchParams: () => mockParams,
  useFocusEffect: (effect: any) => require("react").useEffect(effect, [effect]),
}));
jest.mock("expo-router/js-tabs", () => ({
  BottomTabBarHeightCallbackContext: require("react").createContext(undefined),
  BottomTabBarHeightContext: require("react").createContext(undefined),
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
  Paths: {
    document: { uri: "file:///documents/" },
    cache: { uri: "file:///app/cache/" },
  },
  File: class {
    uri: string;
    constructor(...parts: any[]) {
      this.uri =
        parts.length === 1 && typeof parts[0] === "string"
          ? parts[0]
          : "file:///documents/fixture.jpg";
    }
    copy() {}
    delete() {}
  },
}));
beforeEach(() => {
  mockState = nativeSeed(1800000000000);
  mockParams = { id: "tailored-blazer" };
  mockMutate.mockClear();
  jest.clearAllMocks();
  jest
    .spyOn(AccessibilityInfo, "isReduceMotionEnabled")
    .mockResolvedValue(true);
});
afterEach(() => jest.restoreAllMocks());

test("courier route is a planned itinerary and opens its actual assignment", async () => {
  mockState = switchProfile(mockState, "deliverer-demo", true);
  mockState = CourierDomain.prepareCourierDemo(mockState, mockState.session, {
    now: 1800000000000,
    id: (prefix: string) => `${prefix}-courier-ui`,
  });
  await render(<CourierWorkspace />);
  await fireEvent.press(screen.getByRole("tab", { name: "Route" }));
  expect(screen.getByText("Planned route")).toBeTruthy();
  expect(screen.getByText(/No live location/)).toBeTruthy();
  await fireEvent.press(screen.getAllByText("View assignment")[0]);
  expect(screen.getByText("Next action")).toBeTruthy();
  expect(screen.getByText("Confirm arrival at retailer")).toBeTruthy();
  expect(mockMutate).not.toHaveBeenCalled();
});

test("courier history hides another courier's records and profile shows provisioned identity", async () => {
  mockState = switchProfile(mockState, "deliverer-demo", true);
  mockState.custodyReceipts = [
    {
      receiptId: "foreign-receipt",
      collectorId: "another-courier",
      reference: "Private receipt",
    },
  ];
  await render(<CourierWorkspace />);
  await fireEvent.press(screen.getByRole("tab", { name: "History" }));
  expect(screen.getByText("No activity yet")).toBeTruthy();
  expect(screen.queryByText("Private receipt")).toBeNull();
  await fireEvent.press(screen.getByRole("tab", { name: "Profile" }));
  expect(screen.getByText("CR-024")).toBeTruthy();
  expect(screen.getByText("ShopSure Logistics")).toBeTruthy();
});

test("courier issue reporting saves a scoped record and shows it in history", async () => {
  mockState = switchProfile(mockState, "deliverer-demo", true);
  mockState = CourierDomain.prepareCourierDemo(mockState, mockState.session, {
    now: 1800000000000,
    id: (prefix: string) => `${prefix}-courier-issue`,
  });
  await render(<CourierWorkspace />);
  await fireEvent.press(screen.getAllByText("View assignment")[0]);
  await fireEvent.changeText(
    screen.getByLabelText("Describe the issue"),
    "QA parcel label needs review",
  );
  await fireEvent.press(screen.getByText("Save issue"));
  await screen.findByText("Issue saved. View it in History.");
  const issue = mockState.exceptions.find(
    (item: any) => item.reason === "QA parcel label needs review",
  );
  expect(issue.courierId).toBe("deliverer-demo");
  await fireEvent.press(screen.getByRole("tab", { name: "History" }));
  await fireEvent.press(screen.getByText("Issues"));
  expect(screen.getByText("QA parcel label needs review")).toBeTruthy();
});

function customerOrderFixture(status = "Placed") {
  mockState = switchProfile(mockState, "customer-demo", true);
  const product = mockState.catalog.find(
    (p: any) => p.id === "tailored-blazer",
  );
  const order = {
    id: "ORDER-UI-12345678",
    customerId: "customer-demo",
    smartHandoff: false,
    status,
    method: "pickup",
    town: "Gweru",
    centreId: "gweru",
    createdAt: 1800000000000,
    subtotalCents: 4500,
    shippingCents: 800,
    totalCents: 5300,
    lines: [
      {
        id: product.id,
        sku: product.variants[0].sku,
        name: product.name,
        image: product.image,
        size: "S",
        color: "Emerald",
        qty: 1,
        priceCents: 4500,
      },
    ],
    events: [
      { status: "Placed", at: 1800000000000 },
      ...(status === "Placed" ? [] : [{ status, at: 1800000060000 }]),
    ],
  };
  mockState.orders = [order];
  mockState.parcels = [];
  mockParams = { id: order.id };
  return order;
}

test("customer orders explain retailer pickup without implying customer collection", async () => {
  const order = customerOrderFixture("Collected by ShopSure");
  mockParams = {};
  mockState.orders.push({
    ...order,
    id: "other-owner-order",
    customerId: "another-customer",
  });
  await render(<Orders />);
  expect(screen.getByText("Order 12345678")).toBeTruthy();
  expect(screen.getByText("Picked up from the retailer")).toBeTruthy();
  expect(screen.getByText(/They have not been dispatched yet/)).toBeTruthy();
  expect(screen.queryByText("other-owner-order")).toBeNull();
  expect(screen.queryByText(order.id)).toBeNull();
  await fireEvent.press(screen.getByText("View order"));
  expect(router.push).toHaveBeenCalledWith({
    pathname: "/order/[id]",
    params: { id: order.id },
  });
});

test("order details show recorded totals and updates, with scoped help and full reference on request", async () => {
  const order = customerOrderFixture();
  await render(<Orders />);
  expect(screen.getByText("US$8.00")).toBeTruthy();
  expect(screen.getByText("US$53.00")).toBeTruthy();
  expect(screen.queryByText("Ready to collect")).toBeNull();
  expect(screen.queryByText("Collected")).toBeNull();
  await fireEvent.press(screen.getByText("Help with this order"));
  expect(router.push).toHaveBeenCalledWith({
    pathname: "/support",
    params: { orderId: order.id },
  });
  expect(screen.queryByText(order.id)).toBeNull();
  await fireEvent.press(screen.getByLabelText("Full order reference"));
  expect(screen.getByText(order.id)).toBeTruthy();
});

test("an unowned order route exposes no order, collection code or receipt", async () => {
  customerOrderFixture("Collected");
  mockParams = { id: "someone-elses-order" };
  await render(<Orders />);
  expect(screen.getByText("This order is unavailable")).toBeTruthy();
  expect(screen.queryByText("Your items")).toBeNull();
  await fireEvent.press(screen.getByText("View my orders"));
  expect(router.replace).toHaveBeenCalledWith("/orders");
});

test("eligible collection displays the separate PIN without recording a release", async () => {
  const order = customerOrderFixture("Ready for Pickup");
  jest.spyOn(Date, "now").mockReturnValue(1800000000000);
  mockState.parcels = [
    {
      parcelId: "PARCEL-UI",
      orderId: order.id,
      collectStatus: "READY",
      custody: "CENTRE",
      shelf: "A-01",
      collectionCredential: {
        value: "COLLECTION-UI",
        purpose: "CUSTOMER_COLLECTION",
        authorizationVersion: 2,
        holderAnswer: "7890",
        expiresAt: 1800000100000,
      },
    },
  ];
  await render(<Orders />);
  expect(screen.getByLabelText("Customer collection QR")).toBeTruthy();
  expect(screen.getByText("Your separate PIN: 7890")).toBeTruthy();
  expect(screen.queryByText("Collection receipt")).toBeNull();
  expect(mockMutate).not.toHaveBeenCalled();
});

test("expired collection hides its credential and PIN and offers order-scoped help", async () => {
  const order = customerOrderFixture("Ready for Pickup");
  jest.spyOn(Date, "now").mockReturnValue(1800000000000);
  mockState.parcels = [
    {
      parcelId: "PARCEL-UI",
      orderId: order.id,
      collectStatus: "READY",
      custody: "CENTRE",
      shelf: "A-01",
      collectionCredential: {
        value: "COLLECTION-EXPIRED",
        purpose: "CUSTOMER_COLLECTION",
        authorizationVersion: 2,
        holderAnswer: "7890",
        expiresAt: 1799999999999,
      },
    },
  ];
  await render(<Orders />);
  expect(screen.queryByLabelText("Customer collection QR")).toBeNull();
  expect(screen.queryByText("COLLECTION-EXPIRED")).toBeNull();
  expect(screen.queryByText(/Your separate PIN/)).toBeNull();
  expect(screen.getByText(/Your collection code has expired/)).toBeTruthy();
  await fireEvent.press(screen.getByText("Get help with collection"));
  expect(router.push).toHaveBeenCalledWith({
    pathname: "/support",
    params: { orderId: order.id },
  });
});

test("a released parcel shows its actual receipt and never reoffers the used credential", async () => {
  const order = customerOrderFixture("Collected");
  mockState.parcels = [
    {
      parcelId: "PARCEL-UI",
      orderId: order.id,
      collectStatus: "COLLECTED",
      releaseReceiptId: "RECEIPT-UI-87654321",
      releasedAt: 1800000100000,
      collectionCredential: {
        value: "USED-CODE",
        holderAnswer: "7890",
        redeemedAt: 1800000100000,
      },
    },
  ];
  await render(<Orders />);
  expect(screen.getByText("Collection receipt")).toBeTruthy();
  expect(screen.getByText("Receipt 87654321")).toBeTruthy();
  expect(screen.queryByLabelText("Customer collection QR")).toBeNull();
  expect(screen.queryByText("USED-CODE")).toBeNull();
  expect(screen.queryByText("Cancel demo order")).toBeNull();
  expect(mockMutate).not.toHaveBeenCalled();
});

test("delivered order without a recorded receipt does not promise a receipt", async () => {
  customerOrderFixture("Delivered");
  mockParams = {};
  await render(<Orders />);
  expect(screen.getByText("View order")).toBeTruthy();
  expect(screen.queryByText("View order & receipt")).toBeNull();
});

test("retailer pickup is explained separately from collection by the customer", async () => {
  customerOrderFixture("Collected by ShopSure");
  mockParams = {};
  await render(<Orders />);
  expect(screen.getByText("Picked up from the retailer")).toBeTruthy();
  expect(screen.getByText(/They have not been dispatched yet/)).toBeTruthy();
  expect(screen.queryByText("Collected")).toBeNull();
});

test("customer navigation preserves order, bag count and cancellable router events", async () => {
  const motion = jest
    .spyOn(AccessibilityInfo, "isReduceMotionEnabled")
    .mockResolvedValue(true);
  const names = ["index", "categories", "trends", "bag", "profile"];
  const titles = ["Shop", "Categories", "Trends", "Bag", "Me"];
  const routes = names.map((name) => ({ name, key: `${name}-key` }));
  const emit = jest.fn(() => ({ defaultPrevented: false }));
  const navigateToTab = jest.fn();
  await render(
    <CustomerNavigation
      {...({
        state: { routes, index: 0 },
        descriptors: Object.fromEntries(
          routes.map((route, i) => [
            route.key,
            {
              options: {
                title: titles[i],
                tabBarBadge: i === 3 ? 3 : undefined,
              },
            },
          ]),
        ),
        emitter: { emit },
        navigateToTab,
        insets: { top: 0, left: 0, right: 0, bottom: 16 },
      } as any)}
    />,
  );
  expect(
    screen.getAllByRole("tab").map((tab: any) => tab.props.accessibilityLabel),
  ).toEqual(["Shop", "Categories", "Trends", "Bag, 3 items", "Me"]);
  await fireEvent.press(screen.getByRole("tab", { name: "Categories" }));
  expect(emit).toHaveBeenCalledWith({
    type: "tabPress",
    target: "categories-key",
    canPreventDefault: true,
  });
  expect(navigateToTab).toHaveBeenCalledWith("categories-key");
  emit.mockReturnValue({ defaultPrevented: true });
  await fireEvent.press(screen.getByRole("tab", { name: "Bag, 3 items" }));
  expect(navigateToTab).toHaveBeenCalledTimes(1);
  motion.mockRestore();
});

test("guest Shop has no category tray and collection links stay accessible", async () => {
  await render(<Browse />);
  expect(screen.queryByLabelText("Browse Women")).toBeNull();
  await fireEvent.press(screen.getByLabelText("See more Women Picks"));
  expect(mockState.session).toBeNull();
  expect(router.push).toHaveBeenCalledWith({
    pathname: "/search",
    params: { category: "Women", newOnly: "false" },
  });
});

test("home offers currency and notifications without a duplicate profile utility", async () => {
  await render(<Browse />);
  expect(screen.getByLabelText("Display currency")).toBeTruthy();
  expect(screen.getByLabelText("Notifications")).toBeTruthy();
  expect(screen.queryByLabelText("Your profile")).toBeNull();
});

test("retailer can remove a logo and restore the approved cover without deleting a gallery original", async () => {
  mockState = switchProfile(mockState, "retailer-demo", true);
  const cover = "file:///documents/store-PHOTO-old-cover.jpg";
  mockState.stores.boutique.cover = cover;
  mockState.stores.boutique.logo = "file:///gallery/original-logo.png";
  mockParams = { section: "details" };
  const deletion = jest.spyOn(File.prototype, "delete");
  await render(<StoreSettings />);
  await fireEvent.press(screen.getByText("Remove store logo"));
  expect(screen.getByText("No custom store logo selected.")).toBeTruthy();
  await fireEvent.press(screen.getByText("Restore default cover"));
  expect(mockMutate).not.toHaveBeenCalled();
  expect(mockState.stores.boutique.cover).toBe(cover);
  await fireEvent.press(screen.getByText("Save settings"));
  await screen.findByText("Store settings saved.");
  expect(mockState.stores.boutique.cover).toBe("studio-store-cover.webp");
  expect(mockState.stores.boutique.logo).toBeNull();
  expect(deletion.mock.contexts.map((file: any) => file.uri)).toEqual([cover]);
});

test("leaving during a retailer photo save cannot delete the photo being committed", async () => {
  mockState = switchProfile(mockState, "retailer-demo", true);
  mockParams = { section: "details" };
  const deletion = jest.spyOn(File.prototype, "delete");
  const view = await render(<StoreSettings />);
  await fireEvent.press(screen.getByText("Change store logo"));
  await screen.findByLabelText("Store logo preview");
  let finish!: () => void;
  mockMutate.mockImplementationOnce(
    (fn: any) =>
      new Promise((resolve) => {
        finish = () => {
          mockState = fn(mockState);
          resolve(mockState);
        };
      }),
  );
  await fireEvent.press(screen.getByText("Save settings"));
  await waitFor(() => expect(mockMutate).toHaveBeenCalledTimes(1));
  await view.unmount();
  expect(deletion).not.toHaveBeenCalled();
  await act(async () => finish());
  expect(mockState.stores.boutique.logo).toBe("file:///documents/fixture.jpg");
  expect(deletion).not.toHaveBeenCalled();
});

test("retailer save retry uses corrected form values", async () => {
  mockState = switchProfile(mockState, "retailer-demo", true);
  mockParams = { section: "details" };
  await render(<StoreSettings />);
  await fireEvent.changeText(
    screen.getByLabelText("Store display name"),
    "First draft",
  );
  mockMutate.mockRejectedValueOnce(Error("Could not save this draft."));
  await fireEvent.press(screen.getByText("Save settings"));
  await screen.findByText("Could not save this draft.");
  await fireEvent.changeText(
    screen.getByLabelText("Store display name"),
    "Corrected draft",
  );
  await fireEvent.press(screen.getByText("Retry"));
  await screen.findByText("Store settings saved.");
  expect(mockState.stores.boutique.name).toBe("Corrected draft");
});

test("only authoritative USD is selectable and historical illustrative currency is ignored", async () => {
  mockState.displayCurrency = "ZWG";
  await render(<CurrencySwitch />);
  await fireEvent.press(screen.getByLabelText("Display currency"));
  expect(screen.getByRole("button", { name: "ZiG" })).toBeDisabled();
  expect(screen.getByText("ZiG pricing is not available yet.")).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "USD" }));
  await render(<ProductDetail />);
  expect(screen.getByText("US$45.00")).toBeTruthy();
  expect(mockState.catalog.find((p: any) => p.id === "tailored-blazer").priceCents).toBe(4500);
  expect(mockMutate).not.toHaveBeenCalled();
});

test("currency sheet closes without changing price or preference", async () => {
  await render(<CurrencySwitch />);
  await fireEvent.press(screen.getByLabelText("Display currency"));
  await fireEvent.press(screen.getByRole("button", { name: "Done" }));
  expect(screen.queryByText("ZiG pricing is not available yet.")).toBeNull();
  expect(mockMutate).not.toHaveBeenCalled();
});

test("product card wishlist retry clears the error and never adds to bag", async () => {
  mockState = switchProfile(mockState, "customer-demo", true);
  const product = mockState.catalog.find(
    (p: any) => p.id === "tailored-blazer",
  );
  await render(<ProductTile product={product} />);
  mockMutate.mockRejectedValueOnce(Error("Wishlist could not be saved."));
  await fireEvent.press(screen.getByLabelText("Save Emerald Tailored Blazer"));
  await screen.findByText("Wishlist could not be saved.");
  await fireEvent.press(screen.getByText("Retry"));
  await waitFor(() =>
    expect(mockState.wishlists["customer-demo"]).toContain(product.id),
  );
  expect(screen.queryByText("Wishlist could not be saved.")).toBeNull();
  expect(mockState.baskets["customer-demo"] || []).toHaveLength(0);
});

test("guest quick add requires a real available size and keeps browsing in place", async () => {
  await render(
    <ProductTile
      product={mockState.catalog.find((p: any) => p.id === "tailored-blazer")}
    />,
  );
  await fireEvent.press(
    screen.getByLabelText("Quick add Emerald Tailored Blazer"),
  );
  expect(
    screen.getByLabelText("Add to Bag").props.accessibilityState.disabled,
  ).toBe(true);
  await fireEvent.press(screen.getByLabelText("Quick add size M"));
  await fireEvent.press(screen.getByText("Add to Bag"));
  await screen.findByLabelText("View bag after adding Emerald Tailored Blazer");
  expect(mockState.baskets.guest).toEqual([
    expect.objectContaining({
      id: "tailored-blazer",
      size: "M",
      color: "Emerald",
      qty: 1,
    }),
  ]);
  expect(router.push).not.toHaveBeenCalled();
});

test("quick add rejects stock changes and retries without duplicating a line", async () => {
  const product = mockState.catalog.find(
    (p: any) => p.id === "tailored-blazer",
  );
  await render(<ProductTile product={product} />);
  await fireEvent.press(
    screen.getByLabelText("Quick add Emerald Tailored Blazer"),
  );
  await fireEvent.press(screen.getByLabelText("Quick add size M"));
  mockMutate.mockRejectedValueOnce(Error("Stock changed. Please retry."));
  await fireEvent.press(screen.getByText("Add to Bag"));
  await screen.findByText("Stock changed. Please retry.");
  expect(mockState.baskets.guest || []).toHaveLength(0);
  await fireEvent.press(screen.getByText("Retry"));
  await screen.findByLabelText("View bag after adding Emerald Tailored Blazer");
  expect(mockState.baskets.guest[0].qty).toBe(1);
});

test("empty bag invites discovery with working arrivals and category links", async () => {
  await render(<Bag />);
  expect(screen.getByText("Your next favorite is waiting.")).toBeTruthy();
  await fireEvent.press(screen.getByText("Explore new arrivals"));
  expect(router.push).toHaveBeenCalledWith({
    pathname: "/search",
    params: { newOnly: "true" },
  });
  await fireEvent.press(screen.getByLabelText("Discover Bags"));
  expect(router.push).toHaveBeenLastCalledWith({
    pathname: "/search",
    params: { category: "Bags" },
  });
  await fireEvent.press(screen.getByText("Browse categories"));
  expect(router.navigate).toHaveBeenCalledWith("/(tabs)/categories");
  expect(screen.queryByText("Continue to checkout")).toBeNull();
});

test("welcome permits guest shopping and remembers completion without discarding a bag", async () => {
  mockState.onboarded = false;
  mockState.baskets.guest = [
    { id: "tailored-blazer", sku: "preserved-variant", qty: 1 },
  ];
  const bag = mockState.baskets.guest;
  await render(<Onboarding />);
  expect(screen.getByText("Start shopping")).toBeTruthy();
  expect(screen.getByText("Sign in")).toBeTruthy();
  await fireEvent.press(screen.getByText("Start shopping"));
  await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/(tabs)"));
  expect(mockState.onboarded).toBe(true);
  expect(mockState.session).toBeNull();
  expect(mockState.baskets.guest).toEqual(bag);
});

test("completed welcome stays hidden on a normal returning launch", async () => {
  mockState.onboarded = true;
  await render(<Onboarding />);
  expect(screen.queryByText("Start shopping")).toBeNull();
  expect(mockMutate).not.toHaveBeenCalled();
});

test("welcome persistence failure keeps entry available for a real retry", async () => {
  mockState.onboarded = false;
  mockMutate.mockRejectedValueOnce(
    new Error("Could not save welcome preference."),
  );
  await render(<Onboarding />);
  await fireEvent.press(screen.getByText("Start shopping"));
  await screen.findByText("Could not save welcome preference.");
  expect(mockState.onboarded).toBe(false);
  expect(router.replace).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByText("Start shopping"));
  await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/(tabs)"));
  expect(mockState.onboarded).toBe(true);
});
test("all native sort choices are reachable and change catalog ordering", async () => {
  await render(<Browse mode="trends" />);
  await fireEvent.press(screen.getByText("Sort styles"));
  await fireEvent.press(screen.getByText("Price: high to low"));
  const highest = mockState.catalog
    .filter((p: any) => p.status === "Published")
    .sort((a: any, b: any) => b.priceCents - a.priceCents)[0];
  expect(
    screen.getAllByLabelText(/, US\$/)[0].props.accessibilityLabel,
  ).toContain(highest.name);
});
test("search clears its query and applies a category from the filter sheet", async () => {
  await render(<Browse mode="search" />);
  await fireEvent.changeText(screen.getByLabelText("Search styles"), "blazer");
  await fireEvent.press(screen.getByLabelText("Clear search"));
  expect(screen.getByText("Find your next look")).toBeTruthy();
  await fireEvent.press(screen.getByLabelText("hoodie"));
  await fireEvent.press(screen.getByLabelText("Filters"));
  await fireEvent.press(screen.getByLabelText("Category Men"));
  await fireEvent.press(screen.getByText("Show styles"));
  await fireEvent.press(screen.getByLabelText("Clear search"));
  expect(screen.getByLabelText("Linen Shirt, US$32.50")).toBeTruthy();
  expect(
    screen.queryByLabelText("Emerald Tailored Blazer, US$45.00"),
  ).toBeNull();
});
test("guest category tiles open the selected collection without authentication", async () => {
  await render(<Browse mode="categories" />);
  await fireEvent.press(screen.getByLabelText("Browse Women"));
  expect(router.push).toHaveBeenCalledWith({
    pathname: "/search",
    params: { category: "Women", newOnly: "false" },
  });
  expect(mockState.session).toBeNull();
});
test("a guest configures the actual three-piece editorial look before adding it", async () => {
  await render(<Look />);
  expect(
    screen.getByLabelText("Add complete look").props.accessibilityState
      .disabled,
  ).toBe(true);
  for (const name of [
    "Emerald Tailored Blazer",
    "Ivory Camisole",
    "Structured Handbag",
  ]) {
    await fireEvent.press(screen.getByLabelText(`Choose options for ${name}`));
    if (name !== "Structured Handbag")
      await fireEvent.press(screen.getByLabelText("Size M"));
    await fireEvent.press(screen.getByText("Save outfit selection"));
  }
  await fireEvent.press(screen.getByText("Add complete look"));
  await waitFor(() => expect(mockState.baskets.guest).toHaveLength(3));
  expect(
    mockState.baskets.guest.map((l: any) => [l.id, l.size, l.color]),
  ).toEqual([
    ["tailored-blazer", "M", "Emerald"],
    ["ivory-camisole", "M", "Ivory"],
    ["classic-handbag", "One Size", "Black"],
  ]);
  expect(router.push).toHaveBeenCalledWith("/(tabs)/bag");
});
test("changed stock rejects the entire outfit without a partial bag update", async () => {
  await render(<Look />);
  for (const name of [
    "Emerald Tailored Blazer",
    "Ivory Camisole",
    "Structured Handbag",
  ]) {
    await fireEvent.press(screen.getByLabelText(`Choose options for ${name}`));
    if (name !== "Structured Handbag")
      await fireEvent.press(screen.getByLabelText("Size M"));
    await fireEvent.press(screen.getByText("Save outfit selection"));
  }
  // Another operation holds the second piece after choices were made.
  mockState = {
    ...mockState,
    catalog: mockState.catalog.map((p: any) =>
      p.id === "ivory-camisole"
        ? {
            ...p,
            variants: p.variants.map((v: any) =>
              v.size === "M" ? { ...v, stockHold: true } : v,
            ),
          }
        : p,
    ),
  };
  await fireEvent.press(screen.getByText("Add complete look"));
  await waitFor(() =>
    expect(screen.getByText("This combination is out of stock.")).toBeTruthy(),
  );
  expect(mockState.baskets.guest).toEqual([]);
  expect(router.push).not.toHaveBeenCalled();
});

test("saving a guest wishlist preserves the selected product and variant through the gate", async () => {
  await render(<ProductDetail />);
  await fireEvent.press(screen.getByText("M"));
  await fireEvent.press(screen.getByLabelText("Emerald"));
  await fireEvent.press(screen.getByLabelText("Save to wishlist"));
  expect(mockState.wishlists.guest).toEqual([]);
  expect(router.push).toHaveBeenCalledWith(
    expect.objectContaining({
      pathname: "/auth",
      params: expect.objectContaining({
        next: "save-wishlist",
        productId: "tailored-blazer",
        size: "M",
        color: "Emerald",
      }),
    }),
  );
});

test("product photo thumbnails preserve the selected size", async () => {
  await render(<ProductDetail />);
  await fireEvent.press(screen.getByLabelText("M"));
  await fireEvent.press(screen.getByLabelText("View photograph 2"));
  expect(screen.getByText("2 / 2")).toBeTruthy();
  expect(screen.getByLabelText("M").props.accessibilityState.selected).toBe(
    true,
  );
  await fireEvent.press(screen.getByLabelText("Emerald"));
  expect(screen.getByText("1 / 2")).toBeTruthy();
});

test("wishlist persistence retry does not accidentally add the product to the bag", async () => {
  mockState = switchProfile(mockState, "customer-demo", true);
  await render(<ProductDetail />);
  await fireEvent.press(screen.getByLabelText("M"));
  mockMutate.mockRejectedValueOnce(Error("Could not save wishlist"));
  await fireEvent.press(screen.getByLabelText("Save to wishlist"));
  await screen.findByText("Could not save wishlist");
  await fireEvent.press(screen.getByText("Retry"));
  await waitFor(() =>
    expect(mockState.wishlists["customer-demo"]).toContain("tailored-blazer"),
  );
  expect(mockState.baskets["customer-demo"] || []).toHaveLength(0);
});

test("customer authentication restores Image Search and adopts the guest bag once", async () => {
  mockParams = { next: "visual-search" };
  mockState.accounts.push({
    id: "local-qa",
    name: "QA Shopper",
    contact: "qa@example.test",
    role: "customer",
    credential: {
      algorithm: "bcrypt",
      hash: hashSync("demo-only", 4),
      salt: "fixture",
    },
  });
  const p = mockState.catalog.find((p: any) => p.id === "tailored-blazer");
  mockState.baskets.guest = [
    {
      id: p.id,
      sku: p.variants[0].sku,
      size: p.variants[0].size,
      color: p.variants[0].color,
      qty: 1,
    },
  ];
  mockState.baskets["local-qa"] = [{ ...mockState.baskets.guest[0] }];
  await render(<Auth />);
  expect(screen.getByText("Your bag will be saved to your account.")).toBeTruthy();
  await fireEvent.changeText(
    screen.getByLabelText("Email or phone"),
    "qa@example.test",
  );
  await fireEvent.changeText(
    screen.getByLabelText("Password"),
    "demo-only",
  );
  await fireEvent.press(screen.getByText("Sign in"));
  await waitFor(() =>
    expect(router.replace).toHaveBeenCalledWith("/visual-search"),
  );
  expect(mockState.baskets["local-qa"]).toHaveLength(1);
  expect(mockState.baskets["local-qa"][0].qty).toBe(2);
  expect(mockState.baskets.guest).toEqual([]);
});

test("a directly opened guest checkout offers authentication before purchase controls", async () => {
  await render(<Checkout />);
  expect(screen.getByText("Sign in to continue")).toBeTruthy();
  expect(screen.queryByRole("button",{name:"Confirm order"})).toBeNull();
});
test("one-size products select their real one-size variant", async () => {
  mockParams = { id: "classic-handbag" };
  await render(<ProductDetail />);
  await fireEvent.press(screen.getByText("Add to Bag"));
  await screen.findByLabelText("View Bag");
  expect(mockState.baskets.guest[0]).toMatchObject({
    id: "classic-handbag",
    size: "One Size",
    color: "Black",
  });
});
test("unavailable sizes cannot be selected", async () => {
  const p = mockState.catalog.find((p: any) => p.id === "tailored-blazer");
  p.variants
    .filter((v: any) => v.size === "M")
    .forEach((v: any) => {
      v.stock = 0;
    });
  await render(<ProductDetail />);
  expect(screen.getByLabelText("M · unavailable")).toBeDisabled();
});
test("password visibility is explicitly controlled", async () => {
  await render(<Auth />);
  expect(screen.getByLabelText("Password").props.secureTextEntry).toBe(
    true,
  );
  await fireEvent.press(screen.getByLabelText("Show password"));
  expect(screen.getByLabelText("Password").props.secureTextEntry).toBe(
    false,
  );
  await fireEvent.press(screen.getByLabelText("Hide password"));
  expect(screen.getByLabelText("Password").props.secureTextEntry).toBe(true);
});
test("size guide converts the supplied measurements without fabricating new data", async () => {
  await render(<ProductDetail />);
  await fireEvent.press(screen.getByLabelText("Size guide"));
  await fireEvent.press(screen.getByText("in"));
  expect(screen.getByText(/Chest 33.1–35.0; waist 26.0–28.0 in/)).toBeTruthy();
});
test("filtered wishlist empty results clear locally without losing saved products", async () => {
  mockState = switchProfile(mockState, "customer-demo", true);
  mockState.wishlists[mockState.session.id] = [
    mockState.catalog.find((p: any) => p.name === "Emerald Tailored Blazer").id,
  ];
  await render(<Browse mode="wishlist" />);
  await fireEvent.press(screen.getByLabelText("Filters"));
  await fireEvent.press(screen.getByLabelText("Category Men"));
  await fireEvent.press(screen.getByText("Show styles"));
  expect(screen.getByText("No styles found")).toBeTruthy();
  expect(screen.queryByText("Save something you love")).toBeNull();
  await fireEvent.press(screen.getByText("Clear filters"));
  expect(
    screen.getByLabelText("Emerald Tailored Blazer, US$45.00"),
  ).toBeTruthy();
  expect(router.push).not.toHaveBeenCalled();
});

test("product details omit retailer identity and show stock status", async () => {
  await render(<ProductDetail />);
  expect(screen.queryByText("Emerald Boutique")).toBeNull();
  expect(screen.queryByLabelText("Visit Emerald Boutique")).toBeNull();
  expect(screen.getByText("In Stock")).toBeTruthy();
});
test("a guest storefront shows configured retailer details and only its catalog", async () => {
  mockParams = { sellerId: "boutique" };
  await render(<Browse mode="store" />);
  expect(screen.getByText(mockState.stores.boutique.description)).toBeTruthy();
  expect(screen.getByText("Harare, Zimbabwe")).toBeTruthy();
  expect(
    screen.getByLabelText("Emerald Tailored Blazer, US$45.00"),
  ).toBeTruthy();
  expect(screen.queryByLabelText("Linen Shirt, US$32.50")).toBeNull();
  expect(mockState.session).toBeNull();
});
test("appearance preference persists per owner and updates native theme tokens", async () => {
  const view = await render(<Preferences />);
  const before = screen.getByText("Delivery location").props.style.color;
  await fireEvent.press(screen.getByText("Dark"));
  expect(mockState.preferences.guest.appearance).toBe("dark");
  await view.rerender(<Preferences />);
  expect(screen.getByText("Delivery location").props.style.color).not.toBe(
    before,
  );
});
test("try-on requires authentication and honestly displays a local comparison", async () => {
  mockParams = { productId: "oversized-hoodie", size: "M", color: "Grey" };
  const previewCall = jest.spyOn(tryOnPreviewService, "create");
  const view = await render(<TryOn />);
  expect(screen.getByText("Sign in to continue")).toBeTruthy();
  expect(screen.queryByText("Camera")).toBeNull();
  mockState = switchProfile(mockState, "customer-demo", true);
  await view.rerender(<TryOn />);
  expect(
    screen.getByText("This is not an AI try-on or a size guarantee."),
  ).toBeTruthy();
  await fireEvent.press(screen.getByText("Choose photo from gallery"));
  await screen.findByText("Show demo preview");
  await fireEvent.press(screen.getByText("Show demo preview"));
  expect(screen.getByText("Local style comparison")).toBeTruthy();
  expect(previewCall.mock.results.at(-1)?.value.productImage).toBe(
    "clean-hoodie-grey.webp",
  );
  previewCall.mockRestore();
});
test("try-on returns to the selected product even when opened directly", async () => {
  mockParams = {
    productId: "tailored-blazer",
    size: "M",
    color: "Emerald",
    edit: "selected-sku",
  };
  mockState = switchProfile(mockState, "customer-demo", true);
  await render(<TryOn />);
  await fireEvent.press(screen.getByText("Back to product"));
  expect(router.dismissTo).toHaveBeenCalledWith({
    pathname: "/product/[id]",
    params: {
      id: "tailored-blazer",
      size: "M",
      color: "Emerald",
      edit: "selected-sku",
    },
  });
});
test("native product rejects an absent size, then adds the exact selected variant", async () => {
  await render(<ProductDetail />);
  await fireEvent.press(screen.getByText("Add to Bag"));
  await screen.findByText("Choose a size before adding to your bag.");
  expect(mockState.baskets.guest).toHaveLength(0);
  await fireEvent.press(screen.getByText("S"));
  await fireEvent.press(screen.getByLabelText("Emerald"));
  await fireEvent.press(screen.getByText("Add to Bag"));
  await screen.findByLabelText("View Bag");
  expect(mockState.baskets.guest[0]).toMatchObject({
    size: "S",
    color: "Emerald",
    qty: 1,
  });
});
test("editing a bag variant preserves quantity and returns after one save", async () => {
  const p = mockState.catalog.find((p: any) => p.id === "tailored-blazer");
  const original = p.variants.find((v: any) => v.size === "S");
  mockState.baskets.guest = [
    {
      id: p.id,
      sku: original.sku,
      key: original.sku,
      size: "S",
      color: "Emerald",
      qty: 2,
    },
  ];
  mockParams = { id: p.id, edit: original.sku };
  await render(<ProductDetail />);
  await fireEvent.press(screen.getByText("L"));
  await fireEvent.press(screen.getByText("Update bag"));
  await waitFor(() =>
    expect(router.dismissTo).toHaveBeenCalledWith("/(tabs)/bag"),
  );
  await fireEvent.press(screen.getByText("Update bag"));
  expect(mockMutate).toHaveBeenCalledTimes(1);
  expect(mockState.baskets.guest).toHaveLength(1);
  expect(mockState.baskets.guest[0]).toMatchObject({
    size: "L",
    color: "Emerald",
    qty: 2,
  });
});
test("unconfigured providers are visible but disabled without developer copy", async () => {
  await render(<Auth />);
  expect(screen.getByRole("button", { name: "Continue with Google" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Continue with Apple" })).toBeDisabled();
  expect(screen.queryByText("Social sign-in is not available in this build.")).toBeNull();
  expect(mockMutate).not.toHaveBeenCalled();
  expect(mockState.session).toBeNull();
  await fireEvent.press(screen.getByText("Forgot password?"));
  expect(screen.queryByText("Continue with Google")).toBeNull();
  expect(screen.getByText(/No email or SMS will be sent/)).toBeTruthy();
});
test("local signup requires agreement before creating an account", async () => {
  await render(<Auth />);
  await fireEvent.press(screen.getByText("New here? Sign up"));
  await fireEvent.changeText(screen.getByLabelText("Your name"), "Consent QA");
  await fireEvent.changeText(
    screen.getByLabelText("Email or phone"),
    "consent.qa@example.test",
  );
  await fireEvent.changeText(
    screen.getByLabelText("Password"),
    "Demo-Style-2026",
  );
  await fireEvent.press(screen.getByText("Create account"));
  await screen.findByText(
    "Agree to the practice-account terms before creating an account.",
  );
  expect(mockMutate).not.toHaveBeenCalled();
  expect(mockState.session).toBeNull();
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

test("Collect photo permission retry reopens selection without saving profile fields", async () => {
  const picker = require("expo-image-picker");
  mockState = switchProfile(mockState, "pickup-demo", true);
  picker.requestMediaLibraryPermissionsAsync.mockResolvedValueOnce({
    granted: false,
  });
  await render(<CollectEmployeePanel section="edit" onParcel={jest.fn()} />);
  await fireEvent.press(screen.getByText("Choose profile photo"));
  await screen.findByText(
    "Photo access denied. Allow access in Android settings and retry.",
  );
  picker.launchImageLibraryAsync.mockResolvedValueOnce({ canceled: true });
  await fireEvent.press(screen.getByText("Retry"));
  await waitFor(() =>
    expect(picker.requestMediaLibraryPermissionsAsync).toHaveBeenCalledTimes(2),
  );
  expect(mockMutate).not.toHaveBeenCalled();
});

test("Collect profile photo removal waits for Save and preserves staff assignment", async () => {
  mockState = switchProfile(mockState, "pickup-demo", true);
  mockState.collectEmployeeProfiles = {
    "pickup-demo": {
      fullName: "Gweru QA Team",
      avatarUrl: "data:image/jpeg;base64,fixture",
    },
  };
  await render(<CollectEmployeePanel section="edit" onParcel={jest.fn()} />);
  await fireEvent.press(screen.getByText("Remove profile photo"));
  expect(
    mockState.collectEmployeeProfiles["pickup-demo"].avatarUrl,
  ).toBeTruthy();
  await fireEvent.press(screen.getByText("Save personal profile"));
  await screen.findByText(
    "Personal profile saved. Your assigned centre and permissions are unchanged.",
  );
  expect(mockState.collectEmployeeProfiles["pickup-demo"].avatarUrl).toBe("");
  expect(mockState.session.centreId).toBe("gweru");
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
  await fireEvent.press(screen.getByRole("button", { name: "Parcel details" }));
  expect(screen.getByLabelText("Customer collection code")).toBeTruthy();
  expect(screen.queryByText("Confirm physical release")).toBeNull();
});

test("Collect starts with a focused collection entry and separates incoming scans", async () => {
  mockState = switchProfile(mockState, "pickup-demo", true);
  await render(<CollectWorkspace />);
  expect(screen.getByText("Verify collection")).toBeTruthy();
  expect(screen.queryByLabelText("Incoming parcel code")).toBeNull();
  await fireEvent.press(screen.getByText("Receive incoming parcel"));
  expect(screen.getByLabelText("Incoming parcel code")).toBeTruthy();
  expect(screen.queryByLabelText("Customer collection code")).toBeNull();
});

test("Collect scan rejection has one inline error and retries the entered code", async () => {
  mockState = switchProfile(mockState, "pickup-demo", true);
  const message = "This collection code has already been used.";
  mockMutate
    .mockRejectedValueOnce(Error(message))
    .mockRejectedValueOnce(Error(message));
  await render(<CollectWorkspace />);
  await fireEvent.press(screen.getByText("Open scanner"));
  await fireEvent.changeText(
    screen.getByLabelText("Customer collection code"),
    "QA-USED-CODE",
  );
  await fireEvent.press(screen.getByText("Verify manual code"));
  await screen.findByText(message);
  expect(screen.getAllByText(message)).toHaveLength(1);
  await fireEvent.press(screen.getByText("Retry"));
  await waitFor(() => expect(mockMutate).toHaveBeenCalledTimes(2));
  expect(screen.getAllByText(message)).toHaveLength(1);
});

test("Collect parcel search filters only the assigned centre and clears without losing records", async () => {
  mockState = switchProfile(mockState, "pickup-demo", true);
  mockState.parcels = [
    {
      parcelId: "GWERU-ONE",
      orderId: "QA-ORDER-ONE",
      centreId: "gweru",
      collectStatus: "READY",
      shelf: "A-01",
    },
    {
      parcelId: "GWERU-TWO",
      orderId: "QA-ORDER-TWO",
      centreId: "gweru",
      collectStatus: "INCOMING",
    },
    {
      parcelId: "OTHER-CENTRE",
      orderId: "QA-FOREIGN",
      centreId: "kadoma",
      collectStatus: "READY",
    },
  ];
  await render(<CollectWorkspace />);
  await fireEvent.press(screen.getByRole("tab", { name: "Parcels" }));
  await fireEvent.changeText(
    screen.getByLabelText("Search order or parcel"),
    "GWERU-TWO",
  );
  expect(screen.queryByText("GWERU-ONE")).toBeNull();
  expect(screen.getByText("GWERU-TWO")).toBeTruthy();
  expect(screen.queryByText("OTHER-CENTRE")).toBeNull();
  await fireEvent.changeText(
    screen.getByLabelText("Search order or parcel"),
    "",
  );
  expect(screen.getByText("GWERU-ONE")).toBeTruthy();
  expect(mockMutate).not.toHaveBeenCalled();
});

test("Collect receiving rejects an unchecked parcel then persists inspected storage", async () => {
  mockState = switchProfile(mockState, "collect-kadoma-demo", true);
  mockState.collectVersion = 0;
  const fixtureContext = { now: 1800000000000 };
  mockState = CollectDomain.prepareCollectDemo(
    mockState,
    mockState.session,
    fixtureContext,
  );
  const parcel = CollectDomain.localParcels(mockState, mockState.session).find(
    (item: any) => item.collectStatus === "INCOMING",
  );
  mockState = CollectDomain.identifyIncoming(
    mockState,
    mockState.session,
    parcel.incomingCode,
    fixtureContext,
  );
  const shelf = CollectDomain.shelfAvailability(
    mockState,
    mockState.session,
    parcel.packageType || "STANDARD",
  ).find((location: any) => location.available);
  await render(<CollectWorkspace />);
  await fireEvent.press(screen.getByText("Resume saved receiving"));
  await fireEvent.press(screen.getByText("Confirm receipt and storage"));
  expect(
    mockState.parcels.find((item: any) => item.parcelId === parcel.parcelId)
      .collectStatus,
  ).toBe("INCOMING");
  for (const label of [
    "Parcel identifier matches",
    "Seal matches and is intact",
    "Parcel is undamaged",
    "Authorized courier verified",
    "Physically placed in the selected storage location",
  ]) {
    await fireEvent.press(screen.getByText(label));
  }
  await fireEvent.changeText(
    screen.getByLabelText("Physical package count"),
    String(parcel.packageCount),
  );
  await fireEvent.press(
    screen.getByText(
      `${shelf.displayCode} · ${shelf.occupied}/${shelf.capacity} · ${shelf.reason}`,
    ),
  );
  await fireEvent.press(screen.getByText("Confirm receipt and storage"));
  await screen.findByText("Received and stored. Ready for collection.");
  const stored = mockState.parcels.find(
    (item: any) => item.parcelId === parcel.parcelId,
  );
  expect(stored.collectStatus).toBe("READY");
  expect(stored.custody).toBe("CENTRE");
  expect(stored.inwardReceiptId).toBeTruthy();
});

test("Collect storage relocation requires physical confirmation and records the real move", async () => {
  mockState = switchProfile(mockState, "collect-kadoma-demo", true);
  mockState.collectVersion = 0;
  mockState = CollectDomain.prepareCollectDemo(mockState, mockState.session, {
    now: 1800000000000,
  });
  const parcel = CollectDomain.localParcels(mockState, mockState.session).find(
    (item: any) => item.collectStatus === "READY",
  );
  const available = CollectDomain.shelfAvailability(
    mockState,
    mockState.session,
    parcel.packageType,
  ).find((slot: any) => slot.available);
  await render(<CollectWorkspace />);
  await fireEvent.press(
    screen.getAllByRole("button", { name: "Parcel details" })[0],
  );
  await fireEvent.press(screen.getByText("Change storage location"));
  await fireEvent.press(
    screen.getByLabelText(`Move to ${available.displayCode}`),
  );
  expect(
    screen.getByLabelText("Confirm storage move").props.accessibilityState
      .disabled,
  ).toBe(true);
  await fireEvent.press(screen.getByText("I physically moved the parcel"));
  await fireEvent.press(screen.getByText("Confirm storage move"));
  await waitFor(() =>
    expect(
      mockState.parcels.find((item: any) => item.parcelId === parcel.parcelId)
        .shelf,
    ).toBe(available.displayCode),
  );
  expect(
    mockState.custodyEvents.some(
      (event: any) =>
        event.type === "STORAGE_RELOCATED" &&
        event.parcelId === parcel.parcelId,
    ),
  ).toBe(true);
});

test("Collect All dates is reachable and reveals older centre activity", async () => {
  mockState = switchProfile(mockState, "pickup-demo", true);
  mockState.parcels = [
    {
      parcelId: "QA-OLDER-PARCEL",
      centreId: "gweru",
      collectStatus: "COLLECTED",
      orderId: "QA-OLD-ORDER",
    },
  ];
  mockState.custodyEvents = [
    {
      handoffEventId: "QA-OLD-EVENT",
      parcelId: "QA-OLDER-PARCEL",
      centreId: "gweru",
      type: "RECEIVED",
      at: 1800000000000 - 45 * 86400000,
    },
  ];
  await render(<CollectWorkspace />);
  await fireEvent.press(screen.getByRole("tab", { name: "History" }));
  expect(screen.queryByText("QA-OLDER-PARCEL")).toBeNull();
  await fireEvent.press(screen.getByText("Show all activity"));
  expect(screen.getByText("QA-OLDER-PARCEL")).toBeTruthy();
  await fireEvent.press(screen.getByText("All dates"));
  await fireEvent.press(screen.getByText("Last 7 days"));
  await fireEvent.press(screen.getByText("Last 7 days"));
  await fireEvent.press(screen.getByText("All dates"));
  expect(screen.getByText("QA-OLDER-PARCEL")).toBeTruthy();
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
  await fireEvent.press(screen.getByText("Add product photographs"));
  await screen.findByText("Remove photo 1");
  await fireEvent.press(screen.getByText("Continue"));
  await fireEvent.press(screen.getByText("Configure variants"));
  await fireEvent.press(screen.getByText("Continue"));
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

test("published editor preserves colours, SKUs and current untouched inventory", async () => {
  mockState = switchProfile(mockState, "retailer-demo", true);
  const product = mockState.catalog.find(
    (p: any) => p.id === "tailored-blazer",
  );
  const colors = structuredClone(product.colors);
  const skus = product.variants.map((v: any) => v.sku);
  await render(<Listing />);
  await fireEvent.changeText(screen.getByLabelText("Price in USD"), "45.001");
  await fireEvent.press(screen.getByText("Continue"));
  expect(screen.getByText(/with at most two decimal places/)).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText("Price in USD"), "45.00");
  await fireEvent.press(screen.getByText("Continue"));
  product.variants[1].onHand += 2;
  product.variants[1].stock += 2;
  const latestStock = product.variants[1].stock;
  await fireEvent.press(screen.getByText("Continue"));
  await fireEvent.press(screen.getByText("Save published changes"));
  await screen.findByText("Published changes saved.");
  const saved = mockState.catalog.find((p: any) => p.id === product.id);
  expect(saved.status).toBe("Published");
  expect(saved.colors).toEqual(colors);
  expect(saved.variants.map((v: any) => v.sku)).toEqual(skus);
  expect(saved.variants[1].stock).toBe(latestStock);
});

test("new bag listing uses one-size options and stable combination SKUs", async () => {
  mockState = switchProfile(mockState, "retailer-demo", true);
  mockParams = {};
  await render(<Listing />);
  await fireEvent.changeText(screen.getByLabelText("Product name"), "QA bag");
  await fireEvent.press(screen.getByLabelText("Choose product category"));
  await fireEvent.press(screen.getByText("Bags"));
  await fireEvent.changeText(screen.getByLabelText("Price in USD"), "20");
  await fireEvent.press(screen.getByText("Add product photographs"));
  await screen.findByText("Remove photo 1");
  await fireEvent.press(screen.getByText("Continue"));
  expect(screen.getByLabelText("Sizes (comma separated)").props.value).toBe(
    "One Size",
  );
  await fireEvent.changeText(
    screen.getByLabelText("Colors (comma separated)"),
    "Black, Ivory",
  );
  await fireEvent.press(screen.getByText("Configure variants"));
  await fireEvent.press(screen.getByText("Continue"));
  await fireEvent.press(screen.getByText("Save draft"));
  await screen.findByText("Draft saved.");
  const first = mockState.catalog.find((p: any) => p.name === "QA bag");
  const ivorySku = first.variants.find((v: any) => v.color === "Ivory").sku;
  await fireEvent.press(screen.getByText("Previous"));
  await fireEvent.changeText(
    screen.getByLabelText("Colors (comma separated)"),
    "Ivory, Black",
  );
  await fireEvent.press(screen.getByText("Continue"));
  await fireEvent.press(screen.getByText("Save draft"));
  await screen.findByText("Draft saved.");
  const saved = mockState.catalog.find((p: any) => p.name === "QA bag");
  expect(saved.variants[0].sku).toBe(ivorySku);
  expect(saved.variants.map((v: any) => v.size)).toEqual([
    "One Size",
    "One Size",
  ]);
});

test("Studio overview counts owned published products and its native tabs navigate", async () => {
  mockState = switchProfile(mockState, "retailer-demo", true);
  const published = mockState.catalog.filter(
    (p: any) =>
      p.sellerId === mockState.session.sellerId && p.status === "Published",
  );
  await render(<Studio />);
  expect(
    screen.getByLabelText(`${published.length} Active products`),
  ).toBeTruthy();
  await fireEvent.press(screen.getByText("Add product"));
  expect(router.push).toHaveBeenCalledWith("/listing");
  await fireEvent.press(screen.getByRole("tab", { name: "Products" }));
  expect(screen.getByLabelText("Search Studio products")).toBeTruthy();
  await fireEvent.press(screen.getByRole("tab", { name: "Overview" }));
  expect(screen.getByText("Your store, at a glance")).toBeTruthy();
});

test("retailer order queue recovers from empty search and opens the assigned order", async () => {
  mockState = switchProfile(mockState, "retailer-demo", true);
  await render(<StudioOrders />);
  await fireEvent.changeText(
    screen.getByLabelText("Search orders"),
    "no-order-found",
  );
  expect(screen.getByText("No orders match")).toBeTruthy();
  await fireEvent.press(screen.getByText("Clear order filters"));
  const order = mockState.orders.find((o: any) =>
    o.lines.some((l: any) => l.sellerId === mockState.session.sellerId),
  );
  const action = screen
    .getAllByRole("button")
    .find((node: any) =>
      node.props.accessibilityLabel?.endsWith(`· ${order.id}`),
    );
  await fireEvent.press(action!);
  expect(router.push).toHaveBeenCalledWith({
    pathname: "/studio-order",
    params: { id: order.id },
  });
});

test("retailer legacy order follows actual stock confirmation and readiness rules", async () => {
  mockState = switchProfile(mockState, "retailer-demo", true);
  const order = mockState.orders.find((o: any) => o.id === "SS-STUDIO-1028");
  mockParams = { id: order.id };
  const view = await render(<StudioOrderDetail />);
  expect(screen.queryByText("Items ready for pickup")).toBeNull();
  await fireEvent.press(screen.getByText("Confirm items available"));
  await waitFor(() =>
    expect(
      mockState.orders.find((o: any) => o.id === order.id).fulfillment[
        mockState.session.sellerId
      ].availabilityStatus,
    ).toBe("Available"),
  );
  await view.rerender(<StudioOrderDetail />);
  await fireEvent.press(screen.getByText("Items ready for pickup"));
  await waitFor(() =>
    expect(
      mockState.orders.find((o: any) => o.id === order.id).fulfillment[
        mockState.session.sellerId
      ].collectionStatus,
    ).toBe("Ready for ShopSure collection"),
  );
});

test("retailer order and pickup routes reject another role", async () => {
  mockParams = { id: "SS-STUDIO-1028" };
  const view = await render(<StudioOrderDetail />);
  expect(screen.getByText("This order is unavailable")).toBeTruthy();
  await view.rerender(<StudioPickupDetail />);
  expect(screen.getByText("This pickup is unavailable")).toBeTruthy();
  expect(mockMutate).not.toHaveBeenCalled();
});

test("retailer public preview stays scoped to its store", async () => {
  mockState = switchProfile(mockState, "retailer-demo", true);
  await render(<StudioStore onInsights={jest.fn()} />);
  await fireEvent.press(screen.getByText("View public store"));
  expect(router.push).toHaveBeenCalledWith({
    pathname: "/store",
    params: { sellerId: "boutique" },
  });
});

test("retailer hours save without replacing approval or dispatch origin", async () => {
  mockState = switchProfile(mockState, "retailer-demo", true);
  mockParams = { section: "hours" };
  const original = structuredClone(mockState.stores.boutique);
  await render(<StoreSettings />);
  await fireEvent.changeText(
    screen.getByLabelText("Sunday"),
    "Closed (local demo)",
  );
  await fireEvent.press(screen.getByText("Save settings"));
  await screen.findByText("Store settings saved.");
  expect(mockState.stores.boutique.hours.sunday).toBe("Closed (local demo)");
  expect(mockState.stores.boutique.origin).toBe(original.origin);
  expect(mockState.stores.boutique.status).toBe(original.status);
});

test("repeated collection saves retain a single collection and chosen product", async () => {
  mockState = switchProfile(mockState, "retailer-demo", true);
  mockParams = {};
  await render(<StudioCollectionEditor />);
  await fireEvent.changeText(
    screen.getByLabelText("Collection name"),
    "QA workwear",
  );
  await fireEvent.press(
    screen.getByLabelText("Include Emerald Tailored Blazer"),
  );
  await fireEvent.press(screen.getByText("Save collection"));
  await screen.findByText("Collection saved.");
  await fireEvent.press(screen.getByText("Save collection"));
  await screen.findByText("Collection saved.");
  const saved = mockState.collections.filter(
    (c: any) => c.name === "QA workwear",
  );
  expect(saved).toHaveLength(1);
  expect(saved[0].productIds).toEqual(["tailored-blazer"]);
});

test("archiving a published listing preserves reserved inventory", async () => {
  mockState = switchProfile(mockState, "retailer-demo", true);
  const product = mockState.catalog.find(
    (p: any) => p.id === "tailored-blazer",
  );
  product.variants[0] = {
    ...product.variants[0],
    onHand: 5,
    reserved: 2,
    stock: 3,
  };
  const quantities = product.variants.map(
    ({ sku, onHand, reserved, stock }: any) => ({
      sku,
      onHand,
      reserved,
      stock,
    }),
  );
  const confirm = jest
    .spyOn(Alert, "alert")
    .mockImplementation((_title, _message, buttons) =>
      buttons?.find((button) => button.text === "Archive")?.onPress?.(),
    );
  await render(<Studio />);
  await fireEvent.press(screen.getByRole("tab", { name: "Products" }));
  await fireEvent.press(
    screen.getByLabelText("Options for Emerald Tailored Blazer"),
  );
  await fireEvent.press(screen.getByText("Archive listing"));
  await waitFor(() =>
    expect(mockState.catalog.find((p: any) => p.id === product.id).status).toBe(
      "Archived",
    ),
  );
  expect(
    mockState.catalog.find((p: any) => p.id === product.id).variants,
  ).toMatchObject(quantities);
  confirm.mockRestore();
});

test("legacy unavailable-item reporting follows demo cancellation without a fake refund", async () => {
  mockState = switchProfile(mockState, "retailer-demo", true);
  mockParams = { id: "SS-STUDIO-1029" };
  const notifications = mockState.notifications.length;
  const confirm = jest
    .spyOn(Alert, "alert")
    .mockImplementation((_title, _message, buttons) =>
      buttons?.find((button) => button.text === "Report issue")?.onPress?.(),
    );
  await render(<StudioOrderDetail />);
  await fireEvent.press(screen.getByText("Report an item issue"));
  await fireEvent.press(screen.getByText("Send issue to ShopSure"));
  await waitFor(() =>
    expect(
      mockState.orders.find((o: any) => o.id === "SS-STUDIO-1029").status,
    ).toBe("Cancelled"),
  );
  expect(mockState.notifications).toHaveLength(notifications);
  expect(
    mockState.orders.find((o: any) => o.id === "SS-STUDIO-1029").exception,
  ).toMatch(/no real message or refund/);
  confirm.mockRestore();
});

test("Studio product search and status filters persist across native tab changes", async () => {
  mockState = switchProfile(mockState, "retailer-demo", true);
  await render(<Studio />);
  await fireEvent.press(screen.getByRole("tab", { name: "Products" }));
  expect(screen.queryByLabelText("Edit Linen Shirt")).toBeNull();
  await fireEvent.changeText(
    screen.getByLabelText("Search Studio products"),
    "no-listing-qa",
  );
  expect(screen.getByText("No listings match")).toBeTruthy();
  await fireEvent.press(screen.getByText("Clear listing filters"));
  expect(screen.getByLabelText("Edit Emerald Tailored Blazer")).toBeTruthy();
  await fireEvent.press(
    screen.getByRole("button", { name: "Filter Published" }),
  );
  await fireEvent.changeText(
    screen.getByLabelText("Search Studio products"),
    "blazer",
  );
  await fireEvent.press(screen.getByRole("tab", { name: "Overview" }));
  await fireEvent.press(screen.getByRole("tab", { name: "Products" }));
  expect(screen.getByLabelText("Search Studio products").props.value).toBe(
    "blazer",
  );
  expect(
    screen.getByRole("button", { name: "Filter Published" }).props
      .accessibilityState.selected,
  ).toBe(true);
});

test("stock editing protects reserved units and keeps a published listing intact", async () => {
  mockState = switchProfile(mockState, "retailer-demo", true);
  const product = mockState.catalog.find(
    (p: any) => p.id === "tailored-blazer",
  );
  const variant = product.variants[0];
  variant.onHand = 5;
  variant.reserved = 2;
  variant.stock = 3;
  const colors = product.colors.map((color: any) => ({ ...color }));
  mockParams = { id: product.id, stock: "1" };
  await render(<StockEditor />);
  const field = screen.getByLabelText(
    `On-hand stock · ${variant.size} / ${variant.color}`,
  );
  await fireEvent.changeText(field, "1");
  await fireEvent.press(screen.getByText("Save stock"));
  await screen.findByText(/On-hand stock cannot be below reserved units/);
  expect(router.back).not.toHaveBeenCalled();
  // A different variant can change while this editor is open. Saving the
  // edited SKU must not restore an untouched variant's older physical count.
  const untouched = product.variants[1];
  untouched.onHand += 2;
  untouched.stock += 2;
  const untouchedOnHand = untouched.onHand;
  await fireEvent.changeText(field, "6");
  await fireEvent.press(screen.getByText("Save stock"));
  await waitFor(() => expect(router.back).toHaveBeenCalledTimes(1));
  const saved = mockState.catalog.find((p: any) => p.id === product.id);
  expect(saved.status).toBe("Published");
  expect(saved.colors).toEqual(colors);
  expect(saved.variants[1].onHand).toBe(untouchedOnHand);
  expect(saved.variants[0]).toMatchObject({
    sku: variant.sku,
    reserved: 2,
    onHand: 6,
    stock: 4,
  });
});


test("long real product description expands and collapses", async () => {
  const product = mockState.catalog.find((p:any)=>p.id==="tailored-blazer");
  product.description = "A tailored garment with a clean silhouette. ".repeat(7) + "Final detail.";
  await render(<ProductDetail />);
  expect(screen.queryByText(/Final detail/)).toBeNull();
  await fireEvent.press(screen.getByLabelText("Read More"));
  expect(screen.getByText(/Final detail/)).toBeTruthy();
  await fireEvent.press(screen.getByLabelText("Read Less"));
  expect(screen.queryByText(/Final detail/)).toBeNull();
});
