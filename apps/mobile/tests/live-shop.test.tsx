import React, { useEffect } from "react";
import { Alert, AppState, Text, type AppStateStatus } from "react-native";
import {
  fireEvent,
  render,
  screen,
  act,
  within,
} from "@testing-library/react-native";
import { ApiFailure } from "@shopsure/core/services/api-request.js";
import { router } from "expo-router";
import { chooseImageUpload } from "../src/customer-photo";
import { BagLine } from "../src/bag-ui";
import { beginGoogleSignIn, liveAuth, liveRequest, signOutLiveSession, submitEmailAccess } from "../src/live-api";
import { LiveRetailerApplication } from "../src/live-retailer-application";
import { LiveDeliveryPreferences } from "../src/live-delivery";
import { LiveNotifications } from "../src/live-notifications";
import { LiveRetailerStudio } from "../src/live-retailer-studio";
import { LiveStudioOrders } from "../src/live-studio-orders";
import { LivePilotStaffWorkspace } from "../src/live-pilot-fulfilment";
import { LiveCustomerGate, useLiveShop } from "../src/live-shop";
import { LiveTrends } from "../src/live-trends";
import {
  LiveBag,
  LiveBrowse,
  LiveCheckout,
  LiveOrderDetail,
  LiveOrders,
  LiveProfile,
  LiveAccount,
  LiveProductDetail,
} from "../src/live-screens";
import { Button } from "../src/ui";
import * as nativeUi from "../src/ui";
import { CurrencyProvider } from "../src/display-currency";

let mockGoogleEnabled = false;
let mockQuery: string[] | undefined;
let mockCatalogueCategory: string | undefined;
jest.mock("expo-sqlite/kv-store", () => {
  const entries = new Map<string,string>();
  return {
    getItemSync: (key:string) => entries.get(key) ?? null,
    setItemSync: (key:string,value:string) => entries.set(key,value),
    removeItemSync: (key:string) => entries.delete(key),
    getItem: async (key:string) => entries.get(key) ?? null,
    setItem: async (key:string,value:string) => entries.set(key,value),
    removeItem: async (key:string) => entries.delete(key),
  };
});
jest.mock("expo-router", () => ({
  router: { push: jest.fn(), dismissTo: jest.fn() },
  useLocalSearchParams: () => ({ id: "product", category: mockCatalogueCategory, query: mockQuery }),
  useFocusEffect: (callback: () => void) =>
    require("react").useEffect(callback, [callback]),
}));

jest.mock("react-native-safe-area-context", () => ({
  SafeAreaView: require("react-native").View,
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

jest.mock("../src/live-api", () => ({
  beginGoogleSignIn: jest.fn(),
  get googleSignInEnabled() {
    return mockGoogleEnabled;
  },
  liveRequest: jest.fn(),
  submitEmailAccess: jest.fn(),
  signOutLiveSession: jest.fn(),
  liveAuth: {
    getCookie: jest.fn(() => ""),
    getSession: jest.fn(),
    signIn: { email: jest.fn() },
  },
}));

jest.mock("../src/customer-photo", () => ({
  ...jest.requireActual("../src/customer-photo"),
  chooseImageUpload: jest.fn(),
}));

jest.mock("../src/retailer-document-camera", () => ({
  RetailerDocumentCamera: ({ onConfirm }: {
    onConfirm: (photo: { mime: "image/jpeg"; bytes: ArrayBuffer }) => Promise<void>;
  }) => {
    const { Button } = require("react-native");
    return <Button title="Confirm document photo" onPress={() => void onConfirm({
      mime: "image/jpeg", bytes: new ArrayBuffer(4),
    })} />;
  },
}));

beforeEach(() => {
  mockGoogleEnabled = false;
  jest.spyOn(AppState, "addEventListener").mockReturnValue({ remove: jest.fn() });
});

afterEach(() => {
  jest.mocked(AppState.addEventListener).mockRestore?.();
});

function Probe() {
  const shop = useLiveShop()!;
  useEffect(() => {
    void shop.orders.refresh();
  }, []);
  return (
    <>
      <Text>{shop.catalogue.value?.[0]?.name ?? "Loading catalogue"}</Text>
      <Text>
        {shop.bag.value
          ? "Confirmed bag: " + shop.bag.value.length
          : "Loading bag"}
      </Text>
      {shop.orders.error && <Text>{shop.orders.error}</Text>}
      {shop.bagError && <Text>{shop.bagError}</Text>}
      <Button
        title="Add variant"
        onPress={() => void shop.changeBag("variant", 1)}
      />
      <Button title="Refresh bag" onPress={() => void shop.refreshBag()} />
    </>
  );
}

it("loads connected Categories from the catalogue API and links to the selected category", async () => {
  const request = jest.mocked(liveRequest);
  request.mockClear();
  request.mockImplementation(async (path) => {
    if (path === "/api/me") return { role: "customer" } as never;
    if (path === "/api/catalogue/categories") return ["Bags"] as never;
    return [] as never;
  });

  await render(<LiveCustomerGate><LiveBrowse mode="categories" /></LiveCustomerGate>);
  await fireEvent.press(await screen.findByRole("button", { name: "Bags" }));

  expect(request).toHaveBeenCalledWith(
    "/api/catalogue/categories", "GET", undefined, expect.objectContaining({ signal: expect.anything() }),
  );
  expect(await screen.findByLabelText("Search Bags")).toBeTruthy();
});

it("shows varied in-stock catalogue picks in Trends and opens the selected product", async () => {
  const products = [
    { id: "a", name: "Black blazer", category: "Jackets", count: 3 },
    { id: "b", name: "Blue jacket", category: "Jackets", count: 2 },
    { id: "c", name: "Brown handbag", category: "Bags", count: 1 },
    { id: "d", name: "Sold out dress", category: "Dresses", count: 0 },
  ].map(({ id, name, category, count }) => ({
    id, name, category, price_minor: 1500, image_key: id,
    variants: Array.from({ length: Math.max(1, count) }, (_, index) => ({
      id: id + index, size: null, inStock: count !== 0,
    })),
  }));
  jest.mocked(liveRequest).mockImplementation(async (path) => {
    if (path === "/api/me") throw new ApiFailure({ status: 401 } as never);
    if (path.startsWith("/api/catalogue?")) return products as never;
    return [] as never;
  });

  await render(<LiveCustomerGate><LiveTrends /></LiveCustomerGate>);
  await screen.findByRole("button", { name: "View Black blazer" });
  expect(within(screen.getByTestId("trends-column-0-0")).getAllByRole("button", { name: /^View / }).map((button) => button.props.accessibilityLabel))
    .toEqual(["View Black blazer", "View Blue jacket"]);
  expect(within(screen.getByTestId("trends-column-0-1")).getByRole("button", { name: "View Brown handbag" })).toBeTruthy();
  expect(screen.queryByText("Sold out dress")).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "View Brown handbag" }));
  expect(router.push).toHaveBeenLastCalledWith("/product/c");
});

it("keeps the Trends product identity in quick actions and changes tabs with the server", async () => {
  const item = { id: "shirt", name: "Ivory oversized shirt", category: "Women", price_minor: 1100,
    image_key: "shirt", width: 948, height: 1659, variants: [{ id: "shirt-m", size: "M", inStock: true }] };
  const look = { id: "look", title: "Ivory outfit", image_url: "/media/outfit.webp",
    width: 948, height: 1659, items: [{ product: item, x: 0.5, y: 0.5 }] };
  const request = jest.mocked(liveRequest);
  request.mockClear();
  request.mockImplementation(async (path) => {
    if (path === "/api/me") throw new ApiFailure({ status: 401 } as never);
    if (path.startsWith("/api/trends/feed?")) return {
      items: path.includes("tab=deals") ? [] : [item], next: null, outfits: [look],
      interests: [{ id: "minimalist", label: "Minimalist" }],
    } as never;
    return [] as never;
  });
  await render(<LiveCustomerGate><LiveTrends /></LiveCustomerGate>);
  await fireEvent.press(await screen.findByRole("button", { name: "Actions for Ivory oversized shirt" }));
  expect(screen.queryByText("Ivory outfit")).toBeNull();
  expect(screen.getByRole("header", { name: "Ivory oversized shirt" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Find similar" })).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Close" }));
  await fireEvent.press(screen.getByRole("tab", { name: "Deals" }));
  expect(await screen.findByText("No deals to show yet")).toBeTruthy();
  expect(screen.queryByText("Ivory outfit")).toBeNull();
  expect(request).toHaveBeenCalledWith("/api/trends/feed?tab=deals", "GET", undefined, expect.objectContaining({ signal: expect.anything() }));
  await fireEvent.press(screen.getByRole("tab", { name: "Outfits" }));
  expect(await screen.findByText("Ivory outfit")).toBeTruthy();
  expect(screen.queryByTestId("trends-column-0-0")).toBeNull();
  expect(screen.getByRole("button", { name: "View Ivory oversized shirt" })).toBeTruthy();
});

it("shows recovery if startup fails and restores guest shopping after Retry", async () => {
  let online = false;
  jest.mocked(liveRequest).mockImplementation(async (path) => {
    if (path === "/api/me") throw new ApiFailure({ status: online ? 401 : 0 } as never);
    return [] as never;
  });

  await render(<LiveCustomerGate><Text>Connected shopping</Text></LiveCustomerGate>);
  expect(await screen.findByRole("header", { name: "ShopSure couldn’t connect" })).toBeTruthy();
  expect(screen.queryByText("Connected shopping")).toBeNull();
  online = true;
  await fireEvent.press(screen.getByRole("button", { name: "Retry" }));
  expect(await screen.findByText("Connected shopping")).toBeTruthy();
  expect(screen.queryByText("ShopSure couldn’t connect")).toBeNull();
});

it("rejects malformed category rows and retries without invented categories", async () => {
  let valid = false;
  jest.mocked(liveRequest).mockImplementation(async (path) => {
    if (path === "/api/me") throw new ApiFailure({ status: 401 } as never);
    if (path === "/api/catalogue/categories") return (valid ? ["Bags"] : [null]) as never;
    return [] as never;
  });

  await render(<LiveCustomerGate><LiveBrowse mode="categories" /></LiveCustomerGate>);
  expect(await screen.findByText("Couldn’t load categories.")).toBeTruthy();
  valid = true;
  await fireEvent.press(screen.getByRole("button", { name: "Retry" }));
  expect(await screen.findByRole("button", { name: "Bags" })).toBeTruthy();
});

it("shows a retryable connection error for a malformed catalogue instead of a false empty result", async () => {
  let valid = false;
  jest.mocked(liveRequest).mockImplementation(async (path) => {
    if (path === "/api/me") throw new ApiFailure({ status: 401 } as never);
    if (path.startsWith("/api/catalogue?")) return (valid ? [] : {}) as never;
    return [] as never;
  });

  await render(<LiveCustomerGate><LiveBrowse mode="home" /></LiveCustomerGate>);
  expect(await screen.findByText("Couldn’t load products")).toBeTruthy();
  expect(screen.queryByText("No styles to show yet")).toBeNull();
  valid = true;
  await fireEvent.press(screen.getByRole("button", { name: "Retry" }));
  expect(await screen.findByText("No styles to show yet")).toBeTruthy();
});

it("ignores repeated query parameters and withholds Retry during a search cooldown", async () => {
  jest.useFakeTimers();
  mockCatalogueCategory = "Bags";
  mockQuery = ["a", "b"];
  let attempts = 0;
  try {
    jest.mocked(liveRequest).mockImplementation(async (path) => {
      if (path === "/api/me") throw new ApiFailure({ status: 401 } as never);
      if (path === "/api/catalogue?limit=12&category=Bags" && !attempts++)
        throw new ApiFailure({ status: 429, retryAt: new Date().getTime() + 1000 } as never);
      return [] as never;
    });
    await render(<LiveCustomerGate><LiveBrowse mode="search" /></LiveCustomerGate>);
    await act(async () => { await jest.advanceTimersByTimeAsync(250); });
    expect(screen.getByText("Search is busy. Retry will be available shortly.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
    await act(async () => { await jest.advanceTimersByTimeAsync(1000); });
    expect(attempts).toBe(1);
    await fireEvent.press(screen.getByRole("button", { name: "Retry" }));
    await act(async () => { await jest.advanceTimersByTimeAsync(250); });
    expect(attempts).toBe(2);
    expect(screen.getByText("No matching styles")).toBeTruthy();
  } finally {
    mockCatalogueCategory = undefined;
    mockQuery = undefined;
    jest.useRealTimers();
  }
});

it("returns to the same colour and size on sign-in, writes once on explicit add, clears on sign-out", async () => {
  const product = {
    id: "product",
    name: "Tee",
    price_minor: 125,
    image_key: null,
    variants: [
      { id: "red-m", colour: "Red", size: "M", inStock: true },
      { id: "blue-m", colour: "Blue", size: "M", inStock: true },
      { id: "blue-s", colour: "Blue", size: "S", inStock: true },
    ],
  };
  let signedIn = false;
  const writes: unknown[] = [];
  jest.mocked(liveAuth!.signIn.email).mockImplementation(async () => {
    signedIn = true;
    return { data: {}, error: null } as never;
  });
  jest.mocked(signOutLiveSession).mockImplementation(async () => {
    signedIn = false;
  });
  jest.mocked(liveRequest).mockImplementation(async (path, method, body) => {
    if (path === "/api/me") {
      if (!signedIn) throw new ApiFailure({ status: 401 } as never);
      return { role: "customer" } as never;
    }
    if (path === "/api/catalogue/product") return product as never;
    if (path === "/api/cart" && method === "PUT") {
      writes.push(body);
      return [{ variant_id: "blue-m", quantity: 1 }] as never;
    }
    return [] as never;
  });
  function SignOut() {
    const shop = useLiveShop()!;
    return shop.guest ? null : (
      <Button title="Sign out" onPress={() => void shop.signOut()} />
    );
  }
  await render(
    <LiveCustomerGate>
      <LiveProductDetail />
      <SignOut />
    </LiveCustomerGate>,
  );
  await fireEvent.press(await screen.findByRole("button", { name: "Blue" }));
  await fireEvent.press(screen.getByRole("button", { name: "M" }));
  await fireEvent.press(screen.getByRole("button", { name: "Add to bag" }));
  await fireEvent.changeText(
    screen.getByLabelText("Email"),
    "guest@example.test",
  );
  await fireEvent.changeText(
    screen.getByLabelText("Password"),
    "fixture-password",
  );
  await fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
  expect(await screen.findByRole("button", { name: "Sign out" })).toBeTruthy();
  expect(screen.getByText("Tee")).toBeTruthy();
  expect(
    screen.getByRole("button", { name: "Blue", selected: true }),
  ).toBeTruthy();
  expect(
    screen.getByRole("button", { name: "M", selected: true }),
  ).toBeTruthy();
  const add = screen.getByRole("button", { name: "Add to bag" });
  expect(add).toBeEnabled();
  expect(writes).toHaveLength(0);
  await fireEvent.press(add);
  expect(writes).toEqual([{ variantId: "blue-m", quantity: 1 }]);
  expect(await screen.findByText("Bag Updated")).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Sign out" }));
  expect(
    await screen.findByRole("button", { name: "Blue", selected: false }),
  ).toBeTruthy();
  expect(screen.getByRole("button", { name: "Add to bag" })).toBeDisabled();
  expect(screen.queryByText("Bag Updated")).toBeNull();
});

it("opens bag removal above the scroll content and changes the bag only after confirmation", async () => {
  const onRemove = jest.fn();
  await render(
    <BagLine name="Fixture dress" variant="Emerald · L" quantity={1}
      canIncrease onDecrease={jest.fn()} onIncrease={jest.fn()} onRemove={onRemove} />,
  );
  const open = () => fireEvent.press(screen.getByRole("button", { name: "Remove Fixture dress" }));
  await open();
  expect(screen.getByText("Remove from bag?")).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Keep item" }));
  expect(onRemove).not.toHaveBeenCalled();
  expect(screen.queryByText("Remove from bag?")).toBeNull();
  await open();
  await fireEvent.press(screen.getByRole("button", { name: "Remove item" }));
  expect(onRemove).toHaveBeenCalledTimes(1);
});

it("shows confirmed product bag feedback outside the scrollable detail", async () => {
  jest.mocked(liveRequest).mockImplementation(async (path, method) => {
    if (path === "/api/me") return { role: "customer" } as never;
    if (path === "/api/catalogue/product") {
      return {
        id: "product",
        name: "Published tee",
        category: "Women",
        description: "A synthetic tee with a crew neck.",
        price_minor: 125,
        image_key: null,
        variants: [
          { id: "variant", size: "M", inStock: true, stock: 3 },
          { id: "sold-out", size: "L", inStock: false, stock: 0 },
        ],
      } as never;
    }
    if (path === "/api/cart" && method === "PUT")
      return [{ variant_id: "variant", quantity: 1 }] as never;
    return [] as never;
  });
  const errors = jest.spyOn(console, "error");
  try {
    await render(
      <LiveCustomerGate>
        <LiveProductDetail />
      </LiveCustomerGate>,
    );
    await fireEvent.press(await screen.findByRole("button", { name: "M" }));
    expect(errors.mock.calls.some(([message]) => String(message).includes("same key"))).toBe(false);
  } finally {
    errors.mockRestore();
  }
  expect(screen.queryByText("Women")).toBeNull();
  expect(screen.getByRole("button", { name: "L" })).toBeDisabled();
  expect(screen.getByText("3 available in stock for this selection")).toBeTruthy();
  expect(screen.getByText(/A synthetic tee with a crew neck/)).toBeTruthy();
  expect(screen.queryByText("Bag Updated")).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "Add to bag" }));
  expect(await screen.findByText("Bag Updated")).toBeTruthy();
  const viewBag = await screen.findByRole("button", { name: "View Bag" });
  const footer = viewBag.parent
    ?.parent?.parent;
  expect(footer).toBeTruthy();
  expect(within(footer!).queryByText("Bag Updated")).toBeNull();
  expect(screen.queryByRole("button", { name: "Add to bag" })).toBeNull();
});

it("reconciles an interrupted wishlist save before showing a saved heart", async () => {
  const path = "/api/account/wishlist";
  const product = {
    id: "product",
    name: "Published tee",
    price_minor: 125,
    image_key: null,
    variants: [{ id: "variant", size: "M", inStock: true }],
  };
  const saved = [{ ...product, active: true }];
  let signedIn = false;
  let savedOnServer = false;
  let resolveRefresh!: (products: typeof saved) => void;
  const refresh = new Promise<typeof saved>((resolve) => {
    resolveRefresh = resolve;
  });
  jest.mocked(liveAuth!.signIn.email).mockImplementation(async () => {
    signedIn = true;
    return { data: {}, error: null } as never;
  });
  const request = jest.mocked(liveRequest);
  request.mockClear();
  request.mockImplementation(async (url, method) => {
    if (url === "/api/me") {
      if (!signedIn) throw new ApiFailure({ status: 401 } as never);
      return { role: "customer", wishlist: true } as never;
    }
    if (url === "/api/catalogue/product") return product as never;
    if (url === "/api/catalogue") return [product] as never;
    if (url === path) return (savedOnServer ? await refresh : []) as never;
    if (url === `${path}/product` && method === "PUT") {
      savedOnServer = true;
      throw new ApiFailure({ status: 0, mutation: true } as never);
    }
    return [] as never;
  });
  const wishlistCalls = () =>
    request.mock.calls.filter(([url]) => url.startsWith(path));
  await render(
    <LiveCustomerGate>
      <LiveProductDetail />
    </LiveCustomerGate>,
  );
  await fireEvent.press(
    await screen.findByRole("button", { name: "Save to wishlist" }),
  );
  expect(await screen.findByLabelText("Email")).toBeTruthy();
  expect(wishlistCalls()).toEqual([]);
  expect(
    screen.queryByRole("button", {
      name: "Remove Published tee from wishlist",
    }),
  ).toBeNull();
  await fireEvent.changeText(
    screen.getByLabelText("Email"),
    "customer@example.test",
  );
  await fireEvent.changeText(
    screen.getByLabelText("Password"),
    "fixture password",
  );
  await fireEvent.press(screen.getByRole("button", { name: "Sign in" }));

  const save = () =>
    screen.getByRole("button", { name: "Save Published tee to wishlist" });
  const remove = { name: "Remove Published tee from wishlist" };
  expect(save()).toBeEnabled();
  await fireEvent.press(save());
  expect(
    wishlistCalls().map(([url, method, body]) => [url, method, body]),
  ).toEqual([
    [path, undefined, undefined],
    [`${path}/product`, "PUT", { saved: true }],
    [path, undefined, undefined],
  ]);
  expect(save()).toBeDisabled();
  expect(screen.queryByRole("button", remove)).toBeNull();
  await act(() => resolveRefresh(saved));
  expect(await screen.findByRole("button", remove)).toBeEnabled();
  expect(
    screen.queryByRole("button", { name: "Save Published tee to wishlist" }),
  ).toBeNull();
});

it("keeps the last confirmed delivery town until a conflicted save is reconciled", async () => {
  const path = "/api/account/preferences";
  let conflicted = false;
  let resolveRefresh!: (result: { delivery_town: string }) => void;
  const reconciliation = new Promise<{ delivery_town: string }>((resolve) => {
    resolveRefresh = resolve;
  });
  const request = jest.mocked(liveRequest);
  request.mockClear();
  request.mockImplementation(async (url, method) => {
    if (url === "/api/me") {
      return { role: "customer", delivery_preferences: true } as never;
    }
    if (url === "/api/auth/registration") {
      return { signupLocation: { country: "ZW", cities: ["Harare", "Norton", "Gweru"] } } as never;
    }
    if (url !== path) return [] as never;
    if (method === "PUT") {
      conflicted = true;
      throw new ApiFailure({
        status: 409,
        code: "preferences_changed",
        mutation: true,
      } as never);
    }
    return (
      conflicted ? await reconciliation : { delivery_town: "Harare" }
    ) as never;
  });
  const town = (name: string) => screen.getByRole("button", { name });
  await render(
    <LiveCustomerGate>
      <LiveDeliveryPreferences />
    </LiveCustomerGate>,
  );
  expect(
    await screen.findByRole("button", { name: "Harare", selected: true }),
  ).toBeEnabled();
  await fireEvent.press(town("Norton"));
  expect(request.mock.calls.filter(([url]) => url === path)).toEqual([
    [path],
    [path, "PUT", { delivery_town: "Norton", expected_town: "Harare" }],
    [path],
  ]);
  expect(
    screen.getByRole("button", { name: "Harare", selected: true }),
  ).toBeDisabled();
  expect(town("Norton")).toBeDisabled();
  expect(town("Gweru")).toBeDisabled();
  await act(() => resolveRefresh({ delivery_town: "Gweru" }));
  expect(
    await screen.findByRole("button", { name: "Gweru", selected: true }),
  ).toBeEnabled();
  expect(
    screen.queryByRole("button", { name: "Norton", selected: true }),
  ).toBeNull();
  expect(
    screen.getByText(
      "Check the refreshed delivery preference before changing it again.",
    ),
  ).toBeTruthy();
});

it("keeps an interrupted notification read unconfirmed until an account refresh", async () => {
  const path = "/api/account/notifications";
  const entries = [
    {
      id: "17",
      action: "retailer_application_approved",
      subject_id: "application",
      occurred_at: "2026-11-30T07:00:00Z",
      read: false,
    },
    {
      id: "16",
      action: "pilot_order_confirmed",
      subject_id: "order",
      occurred_at: "2026-11-30T06:00:00Z",
      read: false,
    },
  ];
  const serverRead = new Set<string>();
  let resolveRefresh!: (result: typeof entries) => void;
  const refresh = new Promise<typeof entries>((resolve) => {
    resolveRefresh = resolve;
  });
  const request = jest.mocked(liveRequest);
  request.mockClear();
  request.mockImplementation(async (url, method) => {
    if (url === "/api/me")
      return { role: "customer", notifications: true } as never;
    if (url === path)
      return (serverRead.has("16") ? await refresh : entries) as never;
    if (url === `${path}/17/read` && method === "PUT") {
      serverRead.add("17");
      return { read: true } as never;
    }
    if (url === `${path}/16/read` && method === "PUT") {
      serverRead.add("16");
      throw new ApiFailure({ status: 0, mutation: true } as never);
    }
    return [] as never;
  });
  await render(
    <LiveCustomerGate>
      <LiveNotifications />
    </LiveCustomerGate>,
  );
  const mark = { name: "Mark as read" };
  expect(await screen.findByText("Retailer application approved")).toBeTruthy();
  expect(screen.getByText("Pilot order confirmed")).toBeTruthy();
  const initialControls = screen.getAllByRole("button", mark);
  expect(initialControls).toHaveLength(2);
  await fireEvent.press(initialControls[0]);
  expect(request).toHaveBeenCalledWith(`${path}/17/read`, "PUT", {});
  await fireEvent.press(screen.getByRole("button", mark));
  expect(request).toHaveBeenCalledWith(`${path}/16/read`, "PUT", {});
  expect(screen.getByRole("button", mark)).toBeDisabled();
  expect(
    screen.getByText(
      "Read status could not be confirmed. Refresh notifications before trying again.",
    ),
  ).toBeTruthy();
  await fireEvent.press(
    screen.getByRole("button", { name: "Refresh notifications" }),
  );
  expect(screen.getByRole("button", mark)).toBeDisabled();
  expect(request.mock.calls.filter(([url]) => url === path)).toEqual([
    [path],
    [path],
  ]);
  await act(() =>
    resolveRefresh(
      entries.map((entry) => ({ ...entry, read: serverRead.has(entry.id) })),
    ),
  );
  expect(screen.queryByRole("button", mark)).toBeNull();
  expect(screen.getByText("Pilot order confirmed")).toBeTruthy();
});

it("refreshes live order history and opens the selected order", async () => {
  const id = "d0000000-0000-4000-8000-000000000002";
  let status = "pilot_ready_for_pickup";
  jest.mocked(liveRequest).mockImplementation(async (path) => {
    if (path === "/api/me") return { role: "customer" } as never;
    if (path === "/api/orders")
      return [{ id, status, total_minor: 125 }] as never;
    return [] as never;
  });
  await render(
    <LiveCustomerGate>
      <LiveOrders />
    </LiveCustomerGate>,
  );
  expect(await screen.findByText("Ready for pickup")).toBeTruthy();
  status = "pilot_released";
  await fireEvent.press(screen.getByRole("button", { name: "Refresh orders" }));
  expect(await screen.findByText("Collected")).toBeTruthy();
  await fireEvent.press(
    await screen.findByRole("button", { name: "View order d0000000" }),
  );
  expect(router.push).toHaveBeenCalledWith({
    pathname: "/order/[id]",
    params: { id },
  });
});

it("retries the profile read and shows the signed-in customer's details", async () => {
  jest.mocked(liveRequest).mockImplementation(async (path) => {
    if (path === "/api/me") return { role: "customer" } as never;
    return [] as never;
  });
  jest
    .mocked(liveAuth!.getSession)
    .mockResolvedValueOnce({ data: null, error: { status: 503 } } as never)
    .mockResolvedValueOnce({
      data: {
        user: { name: "Demo Buyer", email: "buyer@example.test" },
        session: { token: "must-not-render" },
      },
      error: null,
    } as never);

  await render(
    <LiveCustomerGate>
      <LiveProfile />
    </LiveCustomerGate>,
  );
  expect(await screen.findByRole("button", { name: "Orders & collection codes" })).toBeTruthy();
  await fireEvent.press(await screen.findByRole("button", { name: "Retry" }));
  expect(await screen.findByText("Demo Buyer")).toBeTruthy();
  expect(screen.getByText("buyer@example.test")).toBeTruthy();
  expect(screen.queryByText("must-not-render")).toBeNull();
});

it("returns to sign-in when Better Auth no longer has a customer session", async () => {
  jest.mocked(liveRequest).mockImplementation(async (path) => {
    if (path === "/api/me") return { role: "customer" } as never;
    return [] as never;
  });
  jest
    .mocked(liveAuth!.getSession)
    .mockResolvedValueOnce({ data: null, error: null });

  await render(
    <LiveCustomerGate>
      <LiveProfile />
    </LiveCustomerGate>,
  );
  expect(await screen.findByRole("button", { name: "Sign in / Sign Up" })).toBeTruthy();
  expect(screen.queryByText("My account")).toBeNull();
});

it("shows the checkout preview returned by the server without placing an order", async () => {
  jest.mocked(liveRequest).mockImplementation(async (path) => {
    if (path === "/api/me") return { role: "customer" } as never;
    if (path === "/api/checkout/preview")
      return {
        currency: "USD",
        subtotal_minor: 242,
        pickup_site: { id: "centre", name: "Town Collection" },
        items: [
          {
            variant_id: "tee",
            name: "Demo tee",
            size: "M",
            quantity: 2,
            unit_minor: 125,
          },
        ],
      } as never;
    return [] as never;
  });
  await render(
    <LiveCustomerGate>
      <LiveCheckout />
    </LiveCustomerGate>,
  );
  expect(await screen.findByText("2 × Demo tee · Size M")).toBeTruthy();
  expect(screen.getByText("Subtotal US$2.42")).toBeTruthy();
  expect(screen.getByText("Town Collection")).toBeTruthy();
  expect(
    screen.getByText("Checkout is currently unavailable."),
  ).toBeTruthy();
  expect(
    screen.queryByRole("button", { name: /place order|pay now/i }),
  ).toBeNull();
  expect(liveRequest).toHaveBeenCalledWith("/api/checkout/preview");
});

it("switches Me to Studio on confirmed access and returns to the application when access is revoked", async () => {
  let approved = false;
  let submitted = false;
  let onAppState: ((state: AppStateStatus) => void) | undefined;
  const remove = jest.fn();
  const listener = jest
    .spyOn(AppState, "addEventListener")
    .mockImplementation((_event, callback) => {
      onAppState = callback;
      return { remove };
    });
  jest.mocked(liveAuth!.getSession).mockResolvedValueOnce({
    data: {
      user: { name: "Fixture applicant", email: "customer@example.test" },
    },
    error: null,
  } as never);
  jest.mocked(liveRequest).mockImplementation(async (path) => {
    if (path === "/api/me")
      return { role: "customer", pilot_retailer: true } as never;
    if (path === "/api/retailer/studio/access") {
      if (approved) return { retailer_id: "fixture", catalogue: true } as never;
      throw new ApiFailure({ status: 403, code: "retailer_approval_required" });
    }
    if (path === "/api/retailer/application")
      return (submitted ? { status: "submitted" } : null) as never;
    return [] as never;
  });

  try {
    const view = await render(
      <LiveCustomerGate>
        <LiveProfile />
      </LiveCustomerGate>,
    );
    await fireEvent.press(
      await screen.findByRole("button", { name: "Apply to become a retailer" }),
    );
    expect(router.push).toHaveBeenLastCalledWith("/pilot-retailer");
    expect(
      screen.queryByRole("button", { name: "Retailer Studio" }),
    ).toBeNull();

    approved = true;
    submitted = true;
    await act(async () => onAppState!("active"));
    await fireEvent.press(
      await screen.findByRole("button", { name: "Retailer Studio" }),
    );
    expect(router.push).toHaveBeenLastCalledWith("/pilot-studio");
    expect(
      screen.queryByRole("button", { name: "Retailer application" }),
    ).toBeNull();

    approved = false;
    await act(async () => onAppState!("active"));
    expect(
      await screen.findByRole("button", { name: "Retailer application" }),
    ).toBeTruthy();
    expect(screen.getByText("Awaiting review")).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Retailer Studio" }),
    ).toBeNull();
    await view.unmount();
    expect(remove).toHaveBeenCalled();
  } finally {
    listener.mockRestore();
  }
});

it("prefills retailer contact and submits the selfie revision with an email code", async () => {
  const draft = {
    id: "application",
    shop_name: "Fixture shop",
    legal_name: "Fixture applicant",
    status: "draft",
    revision: "current",
    has_document: false,
    has_selfie: false,
  };
  jest.mocked(chooseImageUpload).mockResolvedValue({ mime: "image/png", bytes: new ArrayBuffer(4) });
  jest.mocked(liveRequest).mockImplementation(async (path, method) => {
    if (path === "/api/me")
      return { role: "customer", pilot_retailer: true } as never;
    if (path === "/api/retailer/application")
      return (method === "PUT" ? draft : null) as never;
    if (path === "/api/retailer/application/requirements") return {
      identity_details: true,
      selfie_required: true,
      email_code_required: true,
      email: "fixture@example.invalid",
      contact: {
        first_name: "Fixture",
        surname: "applicant",
        residential_address: "Synthetic address",
        phone: "+263771234567",
      },
    } as never;
    if (path === "/api/retailer/application/document/current")
      return { ...draft, has_document: true, revision: "after-document" } as never;
    if (path === "/api/retailer/application/selfie/after-document")
      return { ...draft, has_document: true, has_selfie: true, revision: "after-selfie" } as never;
    if (path === "/api/retailer/application/submit")
      return { ...draft, status: "submitted" } as never;
    return [] as never;
  });
  await render(
    <LiveCustomerGate>
      <LiveRetailerApplication />
    </LiveCustomerGate>,
  );
  await fireEvent.changeText(
    await screen.findByLabelText("Shop name"),
    "Fixture shop",
  );
  expect(screen.getByLabelText("First name")).toHaveProp("value", "Fixture");
  expect(screen.getByLabelText("Residential address")).toHaveProp("value", "Synthetic address");
  await fireEvent.changeText(screen.getByLabelText("National ID number"), "12 345678 A 90");
  await fireEvent.press(
    screen.getByRole("checkbox", { name: "I am 18 or older", checked: false }),
  );
  await fireEvent.press(
    screen.getByRole("checkbox", {
      name: "I agree to private staff review",
      checked: false,
    }),
  );
  await fireEvent.press(
    screen.getByRole("button", { name: "Continue" }),
  );
  await fireEvent.press(await screen.findByRole("button", { name: "Open document camera" }));
  await fireEvent.press(await screen.findByRole("button", { name: "Confirm document photo" }));
  expect(await screen.findByText("Photo attached")).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Continue" }));
  await fireEvent.press(await screen.findByRole("button", { name: "Open front camera" }));
  expect(chooseImageUpload).toHaveBeenCalledWith("camera");
  expect(await screen.findByText("Selfie attached")).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Continue" }));
  await fireEvent.press(await screen.findByRole("button", { name: "Send code" }));
  await fireEvent.changeText(await screen.findByLabelText("Six-digit code"), "123456");
  await fireEvent.press(
    screen.getByRole("button", { name: "Submit application" }),
  );
  expect(await screen.findByText("Application submitted")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Retailer Studio" })).toBeNull();
  expect(liveRequest).toHaveBeenCalledWith(
    "/api/retailer/application/submit",
    "POST",
    { revision: "after-selfie", code: "123456" },
  );
});

it("checks the persisted display name before retrying an unconfirmed profile edit", async () => {
  let name = "Original customer";
  jest.mocked(liveAuth!.getSession).mockImplementation(
    async () =>
      ({
        data: { user: { name, email: "customer@example.test" } },
        error: null,
      }) as never,
  );
  jest.mocked(liveRequest).mockImplementation(async (path, _, body) => {
    if (path === "/api/me")
      return { role: "customer", profile_edit: true } as never;
    if (path === "/api/account/profile") {
      name = (body as { name: string }).name;
      throw new Error("Connection lost after write");
    }
    return [] as never;
  });
  await render(
    <LiveCustomerGate>
      <LiveAccount />
    </LiveCustomerGate>,
  );
  await fireEvent.press(
    await screen.findByRole("button", { name: "Edit display name" }),
  );
  await fireEvent.changeText(
    screen.getByLabelText("Display name"),
    "Updated customer",
  );
  await fireEvent.press(
    screen.getByRole("button", { name: "Save display name" }),
  );
  expect(
    await screen.findByText(/The save could not be confirmed/),
  ).toBeTruthy();
  expect(
    screen.getByRole("button", { name: "Save display name" }),
  ).toBeDisabled();
  await fireEvent.press(
    screen.getByRole("button", { name: "Refresh account" }),
  );
  expect(await screen.findByText("Updated customer")).toBeTruthy();
  expect(
    screen.getByRole("button", { name: "Save display name" }),
  ).toBeDisabled();
  expect(screen.getByText("customer@example.test")).toBeTruthy();
});

it("uses the saved city and requires an explicit collection centre at checkout", async () => {
  const item = { variant_id: "tee", name: "Fixture tee", size: "M", quantity: 1, unit_minor: 125 };
  const destination = { id: "gweru", name: "Gweru Collection", city: "Gweru", shipping_minor: 350, distance_m: 275000 };
  const request = jest.mocked(liveRequest);
  request.mockClear();
  request.mockImplementation(async (path, _method, body) => {
    if (path === "/api/me") return { role: "customer", pilot_checkout: true, delivery_preferences: true } as never;
    if (path === "/api/account/preferences") return { delivery_town: "Gweru" } as never;
    if (path === "/api/checkout/preview") return { currency: "USD", subtotal_minor: 125,
      collection_only: true, pickup_site: { id: "hub", name: "Harare Dispatch" }, items: [item] } as never;
    if (path.startsWith("/api/checkout/pilot/collection-options"))
      return { cities: ["Norton", "Gweru"], centres: path.includes("city=Gweru") ? [destination] : [] } as never;
    if (path === "/api/checkout/pilot/quote") return {
      currency: "USD", subtotal_minor: 125, shipping_minor: 350, total_minor: 475,
      recipient: body, pickup_site: destination, items: [item], delivery_distance_m: 275000,
      quote_id: "quote", expires_at: 1, quote_signature: "signature",
    } as never;
    return [] as never;
  });
  await render(<LiveCustomerGate><LiveCheckout /></LiveCustomerGate>);
  await fireEvent.changeText(await screen.findByLabelText("Recipient name"), "Fixture customer");
  await fireEvent.changeText(screen.getByLabelText("Contact phone"), "+263 771 234 567");
  const choose = await screen.findByRole("button", { name: "Gweru Collection, shipping US$3.50" });
  expect(screen.queryByRole("button", { name: "Delivery" })).toBeNull();
  expect(screen.queryByText(/Harare Dispatch/)).toBeNull();
  expect(screen.getByRole("button", { name: "Review quote" })).toBeDisabled();
  await fireEvent.press(choose);
  await fireEvent.press(screen.getByRole("button", { name: "Review quote" }));
  expect(await screen.findByText("Collection at Gweru Collection")).toBeTruthy();
  expect(screen.getByText("275 km")).toBeTruthy();
  expect(request).toHaveBeenCalledWith("/api/checkout/pilot/quote", "POST", {
    method: "pickup", recipient: "Fixture customer", phone: "+263 771 234 567", collection: { id: "gweru", city: "Gweru" },
  });
});

it("reviews a server-quoted delivery and retries the same pilot confirmation after a lost response", async () => {
  const item = {
    variant_id: "tee",
    name: "Demo tee",
    size: "M",
    quantity: 1,
    unit_minor: 125,
  };
  const pickup_site = { id: "centre", name: "Town Collection" };
  const confirmationBodies: object[] = [];
  jest.mocked(liveRequest).mockImplementation(async (path, _, body) => {
    if (path === "/api/me")
      return { role: "customer", pilot_checkout: true } as never;
    if (path === "/api/checkout/preview")
      return {
        currency: "USD",
        subtotal_minor: 125,
        pickup_site,
        items: [item],
      } as never;
    if (path === "/api/checkout/pilot/quote")
      return {
        currency: "USD",
        subtotal_minor: 125,
        shipping_minor: 325,
        total_minor: 450,
        recipient: body,
        pickup_site: null,
        items: [item],
        quote_id: "quote",
        expires_at: 1,
        quote_signature: "signature",
      } as never;
    if (path === "/api/checkout/pilot/confirm") {
      confirmationBodies.push(body!);
      if (confirmationBodies.length === 1) throw new Error("Connection lost");
      return {
        id: "order",
        currency: "USD",
        subtotal_minor: 125,
        shipping_minor: 325,
        total_minor: 450,
        recipient: (body as { details: object }).details,
        pickup_site: null,
        items: [item],
      } as never;
    }
    return [] as never;
  });
  await render(
    <LiveCustomerGate>
      <LiveCheckout />
    </LiveCustomerGate>,
  );
  await fireEvent.changeText(
    await screen.findByLabelText("Recipient name"),
    "Fixture customer",
  );
  await fireEvent.changeText(
    screen.getByLabelText("Contact phone"),
    "+263 771 234 567",
  );
  await fireEvent.press(screen.getByRole("button", { name: "Delivery" }));
  await fireEvent.changeText(
    screen.getByLabelText("Street address"),
    "12 Fixture Street",
  );
  await fireEvent.changeText(
    screen.getByLabelText("Area or suburb"),
    "Fixture Area",
  );
  await fireEvent.changeText(screen.getByLabelText("Town"), "Gweru");
  await fireEvent.press(screen.getByRole("button", { name: "Review quote" }));
  expect(
    within(await screen.findByTestId("price-total")).getByText("US$4.50"),
  ).toBeTruthy();
  expect(
    within(screen.getByTestId("price-shipping")).getByText("US$3.25"),
  ).toBeTruthy();
  await fireEvent.press(
    screen.getByRole("button", { name: "Confirm order" }),
  );
  expect(
    await screen.findByText(/Order confirmation could not be checked/),
  ).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Edit details" })).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "View orders" }));
  expect(router.push).toHaveBeenCalledWith("/orders");
  await fireEvent.press(
    screen.getByRole("button", { name: "Retry confirmation" }),
  );
  expect(await screen.findByText("Order reference order")).toBeTruthy();
  expect(confirmationBodies).toHaveLength(2);
  expect(confirmationBodies[0]).toEqual(confirmationBodies[1]);
  expect(confirmationBodies[0]).toMatchObject({
    quote_id: "quote",
    idempotency_key: "quote",
    expires_at: 1,
    quote_signature: "signature",
  });
  expect(confirmationBodies[0]).not.toHaveProperty("total_minor");
});

it("requires another explicit confirmation after the server replaces a locked ZiG quote", async () => {
  const pickup_site = { id: "centre", name: "Town Collection" };
  const item = {
    variant_id: "tee",
    name: "Demo tee",
    size: "M",
    quantity: 1,
    unit_minor: 125,
  };
  const confirmations: object[] = [];
  let quoted = 0;
  let latestQuote: object;
  jest.mocked(liveRequest).mockImplementation(async (path, _, body) => {
    if (path === "/api/me")
      return { role: "customer", pilot_checkout: true } as never;
    if (path === "/api/checkout/preview")
      return {
        currency: "USD",
        subtotal_minor: 125,
        pickup_site,
        items: [item],
      } as never;
    if (path === "/api/checkout/pilot/quote") {
      expect(body).toMatchObject({
        currency: "ZWG",
        details: { method: "pickup" },
      });
      const { details } = body as { details: object };
      const amount = ++quoted === 1 ? 5000 : 5250;
      latestQuote = {
        currency: "ZWG",
        subtotal_minor: amount,
        shipping_minor: 0,
        total_minor: amount,
        recipient: details,
        pickup_site,
        items: [{ ...item, unit_minor: amount, line_minor: amount }],
        quote_id: "quote-" + quoted,
        rate_version: "rate-" + quoted,
        expires_at: 123 + quoted,
        quote_signature: "signature-" + quoted,
      };
      return latestQuote as never;
    }
    if (path === "/api/checkout/pilot/confirm") {
      confirmations.push(body!);
      if (confirmations.length === 1)
        throw new ApiFailure({
          status: 409,
          code: "pilot_quote_changed",
          mutation: true,
        });
      return { ...latestQuote, id: "order" } as never;
    }
    return [] as never;
  });

  await render(
    <CurrencyProvider
      readRate={async () => ({
        version: "rate-1",
        zwgPerUsd: "40.00000000",
        expiresAt: new Date().getTime() + 60000,
        allowStaleDisplay: true,
        quoteAvailable: true,
      })}
    >
      <LiveCustomerGate>
        <LiveCheckout />
      </LiveCustomerGate>
    </CurrencyProvider>,
  );
  await fireEvent.changeText(
    await screen.findByLabelText("Recipient name"),
    "Fixture customer",
  );
  await fireEvent.changeText(
    screen.getByLabelText("Contact phone"),
    "+263 771 234 567",
  );
  await fireEvent.press(screen.getByRole("button", { name: "ZiG" }));
  await fireEvent.press(screen.getByRole("button", { name: "Review quote" }));
  expect(
    within(await screen.findByTestId("price-total")).getByText("ZiG 50.00"),
  ).toBeTruthy();
  await fireEvent.press(
    screen.getByRole("button", { name: "Confirm order" }),
  );
  expect(
    await screen.findByText(/order details or price changed/),
  ).toBeTruthy();
  expect(
    screen.queryByRole("button", { name: "Confirm order" }),
  ).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "Review quote" }));
  expect(
    within(await screen.findByTestId("price-total")).getByText("ZiG 52.50"),
  ).toBeTruthy();
  expect(confirmations).toHaveLength(1);
  await fireEvent.press(
    screen.getByRole("button", { name: "Confirm order" }),
  );
  expect(await screen.findByText("Order reference order")).toBeTruthy();
  expect(confirmations).toMatchObject([
    {
      quote_id: "quote-1",
      idempotency_key: "quote-1",
      expires_at: 124,
      quote_signature: "signature-1",
    },
    {
      quote_id: "quote-2",
      idempotency_key: "quote-2",
      expires_at: 125,
      quote_signature: "signature-2",
    },
  ]);
});

it("offers order history from an empty pilot bag after restart", async () => {
  jest.mocked(liveRequest).mockImplementation(async (path) => {
    if (path === "/api/me")
      return { role: "customer", pilot_checkout: true } as never;
    return [] as never;
  });
  await render(
    <LiveCustomerGate>
      <LiveBag />
    </LiveCustomerGate>,
  );
  await fireEvent.press(
    await screen.findByRole("button", { name: "View orders" }),
  );
  expect(router.push).toHaveBeenCalledWith("/orders");
});

it("refreshes an interrupted Studio photo upload without sending the image twice", async () => {
  const path = "/api/retailer/products";
  let uploads = 0;
  let offline = true;
  jest.mocked(chooseImageUpload).mockResolvedValueOnce({ mime: "image/png", bytes: new ArrayBuffer(8) });
  jest.mocked(liveRequest).mockImplementation(async (route, method) => {
    if (route === "/api/me") return { role: "customer", pilot_retailer: true } as never;
    if (route === path + "/draft/photo" && method === "PUT") {
      uploads++;
      throw new ApiFailure({ status: 503, mutation: true } as never);
    }
    if (route === path) {
      if (uploads && offline) throw new ApiFailure({ status: 503 } as never);
      return [{
        id: "draft", name: "Blazer", base_minor: 2500, active: false,
        variants: [{ id: "medium", size: "M", stock: 6 }],
        photo_keys: uploads ? ["front", "back", "side"] : ["front", "back"],
      }] as never;
    }
    return [] as never;
  });
  await render(<LiveCustomerGate><LiveRetailerStudio /></LiveCustomerGate>);
  await fireEvent.press(await screen.findByRole("button", { name: "Manage Blazer" }));
  const button = (name: string) => screen.getByRole("button", { name });
  expect(button("Publish product")).toBeDisabled();
  await fireEvent.press(button("Add photo"));
  await fireEvent.press(await screen.findByRole("button", { name: "Save photo" }));
  expect(await screen.findByText(/change could not be confirmed/)).toBeTruthy();
  expect(button("Add photo")).toBeDisabled();
  await fireEvent.press(button("Refresh products"));
  expect(button("Add photo")).toBeDisabled();
  offline = false;
  await fireEvent.press(button("Refresh products"));
  expect(await screen.findByText(/Photo minimum met/)).toBeTruthy();
  expect(button("Publish product")).toBeEnabled();
  expect(uploads).toBe(1);
});

it("opens an owned draft and keeps publication disabled below the photo minimum", async () => {
  jest.mocked(liveRequest).mockImplementation(async (path) => {
    if (path === "/api/me")
      return { role: "customer", pilot_retailer: true } as never;
    if (path === "/api/retailer/products")
      return [
        {
          id: "draft",
          name: "Fixture tee",
          base_minor: 125,
          active: false,
          variants: [{ id: "medium", size: "M", stock: 1 }],
          photo_keys: ["cover"],
        },
      ] as never;
    return [] as never;
  });
  await render(
    <LiveCustomerGate>
      <LiveRetailerStudio />
    </LiveCustomerGate>,
  );
  await fireEvent.press(
    await screen.findByRole("button", { name: "Manage Fixture tee" }),
  );
  expect(
    screen.getByRole("button", { name: "Publish product" }),
  ).toBeDisabled();
  expect(screen.getByRole("button", { name: "Add photo" })).toBeEnabled();
  expect(screen.getByLabelText("Stock · M")).toHaveProp("value", "1");
});

it("filters the connected Studio catalogue by actual listing state and stock", async () => {
  jest.mocked(liveRequest).mockImplementation(async (path) => {
    if (path === "/api/me")
      return { role: "customer", pilot_retailer: true } as never;
    if (path === "/api/retailer/products") {
      const listing = { base_minor: 125, photo_keys: [] };
      return [
        { ...listing, id: "draft", name: "Blazer draft", active: false,
          review_state: "draft", variants: [{ id: "small", size: "S", stock: 1 }] },
        { ...listing, id: "ready", name: "Blue blazer", active: true,
          review_state: "published", variants: [{ id: "medium", size: "M", stock: 2 }] },
        { ...listing, id: "sold", name: "Green blazer", active: true,
          review_state: "published", variants: [{ id: "large", size: "L", stock: 0 }] },
      ] as never;
    }
    return [] as never;
  });
  await render(<LiveCustomerGate><LiveRetailerStudio /></LiveCustomerGate>);
  await fireEvent.press(await screen.findByRole("button", { name: "Filter Low stock" }));
  expect(screen.getByRole("button", { name: "Manage Blue blazer" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Manage Green blazer" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Manage Blazer draft" })).toBeNull();
  await fireEvent.changeText(screen.getByLabelText("Search products"), "  GREEN  ");
  expect(screen.getByText("No products match")).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Filter Published" }));
  expect(screen.getByRole("button", { name: "Manage Green blazer" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Manage Blue blazer" })).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "Filter Draft" }));
  await fireEvent.press(screen.getByRole("button", { name: "Clear filters" }));
  expect(screen.getByLabelText("Search products")).toHaveProp("value", "");
  expect(screen.getByRole("button", { name: "Manage Blazer draft" })).toBeTruthy();
});

it("edits Studio details and photos before submitting a listing for review", async () => {
  const productsPath = "/api/retailer/products";
  const productPath = `${productsPath}/draft`;
  const expectedRevision = "3abc36e6-31a3-4fd2-aac3-92a887e1df11";
  const originalKeys = ["cover", "side", "rear"];
  const editedDetails = {
    name: "Fixture shoulder bag",
    description: "Synthetic bag with an adjustable strap.",
    category: "Bags",
    base_minor: 620,
  };
  let product = {
    id: "draft",
    name: "Fixture bag",
    base_minor: 500,
    price_minor: 725,
    category: null as string | null,
    description: null as string | null,
    details_revision: expectedRevision,
    review_required: true,
    review_state: "draft",
    active: false,
    variants: [{ id: "bag", size: null, stock: 2 }],
    photo_keys: originalKeys,
  };
  const upload = { mime: "image/png", bytes: new ArrayBuffer(8) };
  const choose = jest.mocked(chooseImageUpload);
  choose.mockClear();
  choose.mockResolvedValueOnce(upload);
  const request = jest.mocked(liveRequest);
  request.mockClear();
  request.mockImplementation(async (path, method) => {
    if (path === "/api/me") {
      return {
        role: "customer",
        pilot_retailer: true,
        pilot_catalogue_details: true,
      } as never;
    }
    if (path === productsPath) return [product] as never;
    if (path === `${productPath}/details` && method === "PUT") {
      product = {
        ...product,
        ...editedDetails,
        details_revision: "6dfaec50-4215-40fc-ae9a-d5bd98750032",
        price_minor: 998,
      };
      return product as never;
    }
    if (path === `${productPath}/gallery` && method === "PUT") {
      product = { ...product, photo_keys: ["cover", "rear", "side"] };
      return { photo_keys: product.photo_keys } as never;
    }
    if (path === `${productPath}/photo/side` && method === "PUT") {
      product = { ...product, photo_keys: ["cover", "rear", "replacement"] };
      return { photo_keys: product.photo_keys } as never;
    }
    if (path === `${productPath}/publication` && method === "PUT") {
      product = { ...product, review_state: "pending_review" };
      return product as never;
    }
    return [] as never;
  });

  await render(
    <LiveCustomerGate>
      <LiveRetailerStudio />
    </LiveCustomerGate>,
  );
  await fireEvent.press(
    await screen.findByRole("button", { name: "Manage Fixture bag" }),
  );
  const publish = () => screen.getByRole("button", { name: "Submit for review" });
  expect(screen.getByText("Retailer base price: US$5.00")).toBeTruthy();
  expect(screen.getByText("Customer-facing price")).toBeTruthy();
  expect(screen.getByText("US$7.25")).toBeTruthy();
  expect(publish()).toBeDisabled();
  await fireEvent.press(
    screen.getByRole("button", { name: "Edit product details" }),
  );
  const name = screen.getByLabelText("Product name");
  const basePrice = screen.getByLabelText("Base price (USD)");
  const save = () =>
    screen.getByRole("button", { name: "Save product details" });
  expect(name).toHaveProp("value", "Fixture bag");
  expect(basePrice).toHaveProp("value", "5.00");
  expect(save()).toBeDisabled();
  await fireEvent.changeText(name, editedDetails.name);
  await fireEvent.changeText(basePrice, "6.20");
  await fireEvent.press(screen.getByRole("button", { name: "Bags" }));
  expect(save()).toBeDisabled();
  await fireEvent.changeText(
    screen.getByLabelText("Product description"),
    editedDetails.description,
  );
  expect(publish()).toBeDisabled();
  await fireEvent.press(save());
  expect(request).toHaveBeenCalledWith(`${productPath}/details`, "PUT", {
    ...editedDetails,
    expected_revision: expectedRevision,
  });
  expect(await screen.findByText("US$9.98")).toBeTruthy();
  expect(screen.getByText(editedDetails.description)).toBeTruthy();
  expect(publish()).toBeEnabled();

  await fireEvent.press(screen.getByRole("button", { name: "Next photo" }));
  await fireEvent.press(screen.getByRole("button", { name: "Move later" }));
  expect(request).toHaveBeenCalledWith(`${productPath}/gallery`, "PUT", {
    keys: ["cover", "rear", "side"],
    expected_keys: originalKeys,
  });
  expect(screen.getByRole("button", { name: "Move later" })).toBeDisabled();
  await fireEvent.press(screen.getByRole("button", { name: "Replace photo" }));
  expect(choose).toHaveBeenCalledTimes(1);
  await fireEvent.press(await screen.findByRole("button", { name: "Save photo" }));
  expect(request).toHaveBeenCalledWith(
    `${productPath}/photo/side`,
    "PUT",
    undefined,
    { upload },
  );
  expect(
    request.mock.calls.some(([path]) => path === "/api/catalogue/draft"),
  ).toBe(false);
  expect(publish()).toBeEnabled();
  await fireEvent.press(publish());
  expect(request).toHaveBeenCalledWith(`${productPath}/publication`, "PUT", {
    active: true,
  });
  expect(await screen.findByRole("button", { name: "Withdraw submission" })).toBeTruthy();
  expect(screen.getByText("Pending review")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Edit product details" })).toBeNull();
});

it("resets a failed cover when the replacement arrives", async () => {
  const photo = (name:string) => <nativeUi.Photo name={name} label="Listing cover" />;
  const view = await render(photo("https://example.test/old"));
  await fireEvent(screen.getByLabelText("Listing cover"), "error", {nativeEvent:{error:"Missing cover"}});
  expect(screen.getByText("Could not load this photograph.")).toBeTruthy();
  await view.rerender(photo("https://example.test/new"));
  expect(screen.queryByText("Could not load this photograph.")).toBeNull();
});

it("blocks review and gallery changes while a stock draft or variant edit is pending", async () => {
  jest.mocked(liveRequest).mockImplementation(async (path) => {
    if (path === "/api/me") return { role:"customer", pilot_retailer:true, pilot_catalogue_details:true, pilot_taxonomy:true } as never;
    if (path === "/api/retailer/products") return [{
      id:"draft", name:"Blazer", base_minor:2500, active:false, review_state:"draft",
      category:"Men", classification_id:"tops", description:"QA",
      variants:[{ id:"medium", size:"M", stock:6 }],
      photo_keys:["front","back","side"],
    }] as never;
    return [] as never;
  });
  await render(<LiveCustomerGate><LiveRetailerStudio /></LiveCustomerGate>);
  await fireEvent.press(await screen.findByRole("button", { name:"Manage Blazer" }));
  const button = (name:string) => screen.getByRole("button", { name });
  const field = screen.getByLabelText("Stock \u00b7 M");
  expect(button("Review product")).toBeEnabled();
  for (const value of ["", "8"]) {
    await fireEvent.changeText(field, value);
    expect(button("Gallery")).toBeDisabled();
    expect(button("Review product")).toBeDisabled();
  }
  await fireEvent.changeText(field, "6");
  expect(button("Review product")).toBeEnabled();
  await fireEvent.press(button("Review product"));
  expect(button("Publish product")).toBeEnabled();
  await fireEvent.press(button("Preview as customer"));
  expect(screen.queryByRole("button",{name:"Publish product"})).toBeNull();
  await fireEvent.press(button("Back to review"));
  await fireEvent.press(button("Edit photos and stock"));
  await fireEvent.press(button("Add variant option"));
  expect(button("Review product")).toBeDisabled();
  expect(button("Camera")).toBeDisabled();
});

it("keeps partial listing details separate across two QA accounts and restores after remount", async () => {
  jest.mocked(liveRequest).mockImplementation(async (path) =>
    path === "/api/me"
      ? { role:"customer", pilot_retailer:true, pilot_catalogue_details:true, pilot_taxonomy:true } as never
      : [] as never);
  const open = async (email:string) => {
    jest.mocked(liveAuth!.getSession).mockResolvedValueOnce({data:{user:{name:"QA",email}}} as never);
    const view = await render(<LiveCustomerGate><LiveRetailerStudio /></LiveCustomerGate>);
    await fireEvent.press(await screen.findByRole("button",{name:"Create product draft"}));
    await screen.findByLabelText("Product name");
    return view;
  };
  const first = await open("first@example.test");
  await fireEvent.changeText(screen.getByLabelText("Product name"),"Private tee");
  await fireEvent.changeText(screen.getByLabelText("Base price (USD)"),"25.50");
  await first.unmount();
  const second = await open("second@example.test");
  expect(screen.getByLabelText("Product name")).toHaveProp("value","");
  await second.unmount();
  await open("first@example.test");
  expect(screen.getByLabelText("Product name")).toHaveProp("value","Private tee");
  expect(screen.getByLabelText("Base price (USD)")).toHaveProp("value","25.50");
});

it("selects XL once and submits the five independent stock amounts through Studio V2", async () => {
  const session=jest.mocked(liveAuth!.getSession);
  session.mockResolvedValueOnce({data:{user:{name:"Retailer",email:"studio@example.test"}}} as never);
  const request=jest.mocked(liveRequest);
  request.mockClear();
  request.mockImplementation(async(path,method)=>{
    if(path==="/api/me") return {role:"customer",pilot_retailer:true,pilot_catalogue_details:true,pilot_taxonomy:true} as never;
    if(path==="/api/classifications") return [{id:"tops",parent:"Men",child:"Tops"}] as never;
    if(path==="/api/retailer/products"&&method==="POST")return {id:"v2"} as never;
    return [] as never;
  });
  await render(<LiveCustomerGate><LiveRetailerStudio/></LiveCustomerGate>);
  const press=async(name:string)=>fireEvent.press(await screen.findByRole("button",{name}));
  await press("Create product draft");
  await fireEvent.changeText(await screen.findByLabelText("Product name"),"Classic cotton tee");
  await fireEvent.changeText(screen.getByLabelText("Base price (USD)"),"25.50");
  await fireEvent.changeText(screen.getByLabelText("Product description"),"QA tee");
  await press("Choose category");
  await press("Men");
  await press("Tops");
  await press("Use Tops");
  await press("Continue to stock");
  await press("XL");
  const shades=["Brown","Black","Beige","Cream","Red"];
  for(const shade of shades)await press(shade);
  await press("XL measurements \u00b7 Optional");
  await fireEvent.changeText(screen.getByLabelText("Chest (cm)"),"112");
  await fireEvent.changeText(screen.getByLabelText("Length (cm)"),"74");
  await press("Set stock");
  for(const [i,shade] of shades.entries()){
    await fireEvent.changeText(screen.getByLabelText("Stock for XL "+shade),String((i+1)*5));
  }
  await press("Remove Beige");
  expect(screen.getByText(/4 colours.*60 units/)).toBeTruthy();
  await press("Undo last change");
  expect(screen.getByText(/5 colours.*75 units/)).toBeTruthy();
  await press("Continue to photos");
  expect(request).toHaveBeenCalledWith("/api/retailer/products","POST",expect.objectContaining({
    base_minor:2550,classification_id:"tops",size_guide:[{size:"XL",measurements:"Chest 112 cm, Length 74 cm"}],
    variants:shades.map((colour,i)=>({colour,size:"XL",stock:(i+1)*5})),
  }));
});

it("explains blocked Studio saves and saves five stocked variants of the same size", async () => {
  const request = jest.mocked(liveRequest);
  request.mockClear();
  request.mockImplementation(async (path, method) => {
    if (path === "/api/me")
      return { role: "customer", pilot_retailer: true } as never;
    if (path === "/api/retailer/products" && method === "POST")
      return { id: "new-draft" } as never;
    return [] as never;
  });
  await render(
    <LiveCustomerGate>
      <LiveRetailerStudio />
    </LiveCustomerGate>,
  );
  await fireEvent.press(
    await screen.findByRole("button", { name: "Create product draft" }),
  );
  await fireEvent.changeText(
    screen.getByLabelText("Product name"),
    "Pilot tee",
  );
  await fireEvent.changeText(
    screen.getByLabelText("Base price (USD)"),
    "12.00",
  );
  await fireEvent.press(screen.getByRole("button", { name: "Continue to variants" }));
  const saveDraft = () => screen.getByRole("button", { name: "Save draft" });
  expect(saveDraft()).toBeDisabled();
  expect(screen.getByText(/Option 1. Enter a whole stock quantity/)).toBeTruthy();
  for (let index = 1; index < 5; index++) {
    await fireEvent.press(screen.getByRole("button", { name: "Add variant" }));
  }
  const colours = ["Brown", "Teal", "Beige", "Cream", "Red"];
  for (const [index, colour] of colours.entries()) {
    const option = index + 1;
    await fireEvent.press(screen.getByRole("button", {
      name: `Size for option ${option} (optional): Choose an option`,
    }));
    await fireEvent.press(screen.getByRole("button", { name: "XL" }));
    await fireEvent.press(screen.getByRole("button", {
      name: `Colour for option ${option} (optional): Choose an option`,
    }));
    if (colour === "Teal") {
      await fireEvent.press(screen.getByRole("button", { name: "Enter manually" }));
      await fireEvent.changeText(screen.getByLabelText("Custom colour"), " brown ");
      expect(screen.getByText(/Option 2.*already appears in option 1/)).toBeTruthy();
      expect(saveDraft()).toBeDisabled();
      await fireEvent.changeText(screen.getByLabelText("Custom colour"), colour);
      await fireEvent.press(screen.getByRole("button", {
        name: `Colour for option ${option} (optional): ${colour}`,
      }));
    } else {
      await fireEvent.press(screen.getByRole("button", { name: colour, exact: true }));
    }
    await fireEvent.changeText(
      screen.getByLabelText(`Stock for option ${option}`),
      String(option * 5),
    );
    if (option === 1) {
      expect(screen.getByText(/Option 2. Choose a size. Choose a colour./)).toBeTruthy();
    }
  }
  expect(saveDraft()).toBeEnabled();
  await fireEvent.press(saveDraft());
  expect(request).toHaveBeenCalledWith("/api/retailer/products", "POST", {
    name: "Pilot tee",
    base_minor: 1200,
    variants: colours.map((colour, index) => ({
      size: "XL",
      colour,
      stock: (index + 1) * 5,
    })),
  });
});

it("confirms pilot cancellation and keeps the order in history state", async () => {
  jest.mocked(liveRequest).mockImplementation(async (path) => {
    if (path === "/api/me")
      return { role: "customer", pilot_checkout: true } as never;
    if (path === "/api/orders/product")
      return {
        id: "product",
        status: "pilot_confirmed",
        total_minor: 125,
      } as never;
    if (path === "/api/orders/product/pilot-cancel")
      return { id: "product", status: "pilot_canceled" } as never;
    return [] as never;
  });
  const dialog = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  try {
    await render(
      <LiveCustomerGate>
        <LiveOrderDetail />
      </LiveCustomerGate>,
    );
    await fireEvent.press(
      await screen.findByRole("button", { name: "Cancel pilot order" }),
    );
    expect(liveRequest).not.toHaveBeenCalledWith(
      "/api/orders/product/pilot-cancel",
      "POST",
      {},
    );
    await act(() =>
      dialog.mock.calls[0][2]
        ?.find(({ text }) => text === "Cancel order")
        ?.onPress?.(),
    );
    expect(await screen.findByText("Order cancelled")).toBeTruthy();
    expect(screen.getByText("No payment was taken.")).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Cancel pilot order" }),
    ).toBeNull();
  } finally {
    dialog.mockRestore();
  }
});

it.each([
  [404, "not_found", "Checkout is currently unavailable"],
  [
    409,
    "select_one_retailer",
    "Review your bag and keep items from one retailer.",
  ],
])(
  "handles a %d checkout response without rendering a preview",
  async (status, code, text) => {
    jest.mocked(liveRequest).mockImplementation(async (path) => {
      if (path === "/api/me") return { role: "customer" } as never;
      if (path === "/api/checkout/preview")
        throw new ApiFailure({ status, code });
      return [] as never;
    });
    await render(
      <LiveCustomerGate>
        <LiveCheckout />
      </LiveCustomerGate>,
    );
    expect(await screen.findByText(text)).toBeTruthy();
    expect(screen.queryByText(/Subtotal/)).toBeNull();
  },
);

it.each([
  ["direct detail", undefined, false],
  ["older API", "not_found", true],
  ["unavailable order", "order_not_found", false],
])(
  "loads %s with the expected order-history fallback",
  async (_, code, fallback) => {
    const order = {
      id: "product",
      status: "paid",
      total_minor: 125,
      items: [{ name: "Snapshot tee", quantity: 1, unit_minor: 125 }],
    };
    const paths: string[] = [];
    jest.mocked(liveRequest).mockImplementation(async (path) => {
      paths.push(path);
      if (path === "/api/me") return { role: "customer" } as never;
      if (path === "/api/orders/product") {
        if (code) throw new ApiFailure({ status: 404, code });
        return order as never;
      }
      if (path === "/api/orders") return [order] as never;
      return [] as never;
    });
    await render(
      <LiveCustomerGate>
        <LiveOrderDetail />
      </LiveCustomerGate>,
    );
    if (code === "order_not_found") {
      expect(await screen.findByText("Order unavailable")).toBeTruthy();
    } else {
      expect(await screen.findByText(/Snapshot tee/)).toBeTruthy();
    }
    expect(paths.includes("/api/orders")).toBe(fallback);
  },
);

it("keeps the confirmed order visible through a connection failure and refreshes its status on retry", async () => {
  let reads = 0;
  jest.mocked(liveRequest).mockImplementation(async (path) => {
    if (path === "/api/me") return { role: "customer" } as never;
    if (path === "/api/orders/product") {
      if (++reads === 2) throw new ApiFailure({ code: "connection_failed" });
      return {
        id: "product",
        status: reads === 1 ? "ready_for_pickup" : "released",
        total_minor: 125,
      } as never;
    }
    return [] as never;
  });
  await render(
    <LiveCustomerGate>
      <LiveOrderDetail />
    </LiveCustomerGate>,
  );
  expect(await screen.findByText("ready for pickup")).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Refresh order" }));
  const retry = await screen.findByRole("button", { name: "Retry" });
  expect(screen.getByText("ready for pickup")).toBeTruthy();
  expect(
    screen.getByRole("button", { name: "Show pickup code" }),
  ).toBeDisabled();
  await fireEvent.press(retry);
  expect(await screen.findByText("released")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Show pickup code" })).toBeNull();
});

it.each([
  [
    "deliverer",
    "pilot_assigned",
    "Dispatch to centre",
    "dispatch",
    "In transit",
  ],
  [
    "pickup_operator",
    "pilot_ready_for_pickup",
    "Release pickup",
    "release",
    "Collected",
  ],
])(
  "restricts the live native workspace to the %s pilot queue",
  async (role, status, button, action, updated) => {
    const order = {
      id: "pilot-order",
      status,
      method: "pickup",
      centre_id: "centre",
      items: [],
    };
    const request = jest.mocked(liveRequest);
    request.mockClear();
    request.mockImplementation(async (path, method) => {
      if (path === "/api/me") return { role, pilot_fulfilment: true } as never;
      if (path === "/api/pilot/fulfilment") return { orders: [order] } as never;
      if (path === "/api/pilot/fulfilment/pilot-order" && method === "POST") {
        order.status =
          action === "dispatch" ? "pilot_in_transit" : "pilot_released";
        return order as never;
      }
      throw new Error(`Unexpected path ${path}`);
    });
    await render(
      <LiveCustomerGate
        staffWorkspace={(staff) => <LivePilotStaffWorkspace {...staff} />}
      >
        <Text>Customer routes</Text>
      </LiveCustomerGate>,
    );
    const next = await screen.findByRole("button", { name: button });
    expect(screen.queryByText("Customer routes")).toBeNull();
    if (action === "release") {
      expect(next).toBeDisabled();
      await fireEvent.changeText(
        screen.getByLabelText("Pickup code"),
        "ab0123456789cdef",
      );
    }
    await fireEvent.press(next);
    expect(await screen.findByText(updated)).toBeTruthy();
    expect(request).toHaveBeenCalledWith(
      "/api/pilot/fulfilment/pilot-order",
      "POST",
      {
        action,
        ...(action === "release" && { code: "AB0123456789CDEF" }),
      },
    );
    expect(
      request.mock.calls.some(([path]) => path.startsWith("/api/catalogue")),
    ).toBe(false);
  },
);

it("removes a confirmed delivery destination even when the queue refresh fails", async () => {
  const request = jest.mocked(liveRequest);
  let delivered = false;
  request.mockImplementation(async (path) => {
    if (path === "/api/me")
      return { role: "deliverer", pilot_fulfilment: true } as never;
    if (path === "/api/pilot/fulfilment/pilot-order") {
      delivered = true;
      return {} as never;
    }
    if (delivered) throw new Error("Queue offline");
    return {
      orders: [
        {
          id: "pilot-order",
          status: "pilot_in_transit",
          method: "delivery",
          items: [],
          centre_id: null,
          destination: {
            street: "Fixture Street",
            area: "Fixture Area",
            town: "Gweru",
          },
        },
      ],
    } as never;
  });
  await render(
    <LiveCustomerGate
      staffWorkspace={(staff) => <LivePilotStaffWorkspace {...staff} />}
    >
      <Text>Customer routes</Text>
    </LiveCustomerGate>,
  );
  expect(
    await screen.findByText("Fixture Street, Fixture Area, Gweru"),
  ).toBeTruthy();
  await fireEvent.changeText(
    screen.getByLabelText("Delivery code"),
    "ab0123456789cdef",
  );
  await fireEvent.press(
    screen.getByRole("button", { name: "Confirm delivery" }),
  );
  expect(await screen.findByText("Delivered")).toBeTruthy();
  expect(screen.queryByText("Fixture Street, Fixture Area, Gweru")).toBeNull();
  expect(request).toHaveBeenCalledWith(
    "/api/pilot/fulfilment/pilot-order",
    "POST",
    {
      action: "deliver",
      code: "AB0123456789CDEF",
    },
  );
});

it("uses the pilot code endpoint only while a pilot pickup is ready", async () => {
  let status = "pilot_ready_for_pickup";
  const request = jest.mocked(liveRequest);
  request.mockClear();
  request.mockImplementation(async (path) => {
    if (path === "/api/me")
      return { role: "customer", pilot_fulfilment: true } as never;
    if (path === "/api/orders/product")
      return { id: "product", status, total_minor: 125 } as never;
    if (path === "/api/pilot/fulfilment/product/code")
      return { code: "AB0123456789CDEF" } as never;
    return [] as never;
  });
  await render(
    <LiveCustomerGate>
      <LiveOrderDetail />
    </LiveCustomerGate>,
  );
  expect(await screen.findByText("Ready for pickup")).toBeTruthy();
  expect(
    screen.queryByRole("button", { name: "Cancel pilot order" }),
  ).toBeNull();
  await fireEvent.press(
    screen.getByRole("button", { name: "Show pickup code" }),
  );
  expect(await screen.findByText("AB0123456789CDEF")).toBeTruthy();
  status = "pilot_released";
  await fireEvent.press(screen.getByRole("button", { name: "Refresh order" }));
  expect(await screen.findByText("Collected")).toBeTruthy();
  expect(screen.queryByText("AB0123456789CDEF")).toBeNull();
  expect(screen.queryByRole("button", { name: "Show pickup code" })).toBeNull();
});

it("debounces, cancels, and reuses normalized public searches", async () => {
  jest.useFakeTimers();
  try {
    const requests: {
      query: string;
      signal?: AbortSignal;
      finish: (data: unknown) => void;
    }[] = [];
    jest
      .mocked(liveRequest)
      .mockImplementation(async (path, _method, _body, options) => {
        if (path === "/api/me") return { role: "customer" } as never;
        const query = new URL(path, "https://shop.example").searchParams.get(
          "query",
        );
        if (!query) return [] as never;
        return new Promise((finish) =>
          requests.push({ query, signal: options?.signal, finish }),
        );
      });
    const product = (name: string) => [
      { id: name, name, price_minor: 125, image_key: null, variants: [] },
    ];
    const mounted = await render(
      <LiveCustomerGate>
        <LiveBrowse mode="search" />
      </LiveCustomerGate>,
    );
    const input = () => screen.getByLabelText("Search products");
    const wait = async () =>
      act(async () => {
        jest.advanceTimersByTime(260);
      });
    await fireEvent.changeText(input(), "c");
    await wait();
    expect(requests).toHaveLength(0);
    await fireEvent.changeText(input(), "cot");
    await fireEvent.changeText(input(), "cotton");
    await wait();
    expect(requests.map(({ query }) => query)).toEqual(["cotton"]);
    await fireEvent.changeText(input(), "linen");
    await wait();
    expect(requests[0].signal?.aborted).toBe(true);
    await act(async () => {
      requests[1].finish(product("Linen trousers"));
      requests[0].finish(product("Cotton tee"));
    });
    expect(screen.getByText("Linen trousers")).toBeTruthy();
    expect(screen.queryByText("Cotton tee")).toBeNull();
    await fireEvent.changeText(input(), "");
    await wait();
    await fireEvent.changeText(input(), " LINEN ");
    await wait();
    expect(requests).toHaveLength(2);
    expect(screen.getByText("Linen trousers")).toBeTruthy();
    await fireEvent.changeText(input(), "shoes");
    await wait();
    await mounted.unmount();
    expect(requests[2].signal?.aborted).toBe(true);
  } finally {
    jest.useRealTimers();
  }
});

it("renders confirmed catalogue and bag despite an unrelated orders failure and blocks a duplicate ambiguous write", async () => {
  const request = jest.mocked(liveRequest);
  let failOrders!: (error: Error) => void;
  let writes = 0;
  let cart: object[] = [];
  request.mockImplementation(async (path, method) => {
    if (path === "/api/me") return { role: "customer" } as never;
    if (path.startsWith("/api/catalogue"))
      return [{ id: "product", name: "Published tee", price_minor: 125, variants: [] }] as never;
    if (path === "/api/orders")
      return new Promise((_, reject) => {
        failOrders = reject;
      });
    if (method === "PUT") {
      writes++;
      cart = [{ variant_id: "variant", quantity: 1 }];
      throw new ApiFailure({ status: 503, mutation: true } as never);
    }
    return cart as never;
  });
  await render(
    <LiveCustomerGate>
      <Probe />
    </LiveCustomerGate>,
  );
  expect(await screen.findByText("Published tee")).toBeTruthy();
  expect(await screen.findByText("Confirmed bag: 0")).toBeTruthy();
  await act(async () => {
    failOrders(new Error("Orders unavailable"));
  });
  expect(screen.getByText("Orders unavailable")).toBeTruthy();
  expect(screen.getByText("Published tee")).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Add variant" }));
  await screen.findByText(/could not confirm the change/);
  await fireEvent.press(screen.getByRole("button", { name: "Add variant" }));
  expect(writes).toBe(1);
  await fireEvent.press(screen.getByRole("button", { name: "Refresh bag" }));
  expect(await screen.findByText("Confirmed bag: 1")).toBeTruthy();
});

it("keeps a withdrawn item removable and disables pilot checkout", async () => {
  jest.mocked(liveRequest).mockImplementation(async (path) => {
    if (path === "/api/me")
      return { role: "customer", pilot_checkout: true } as never;
    if (path === "/api/cart")
      return [
        {
          variant_id: "fixture",
          name: "Fixture tee",
          size: "M",
          quantity: 1,
          unit_minor: 500,
          withdrawn: true,
        },
      ] as never;
    return [] as never;
  });
  await render(
    <LiveCustomerGate>
      <LiveBag />
    </LiveCustomerGate>,
  );
  expect(
    await screen.findByText("This item is no longer available."),
  ).toBeTruthy();
  expect(screen.getByText("Remove unavailable items before checking out.")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Continue to checkout" })).toBeDisabled();
  expect(
    screen.getByRole("button", { name: "Increase quantity" }),
  ).toBeDisabled();
  expect(
    screen.getByRole("button", { name: "Remove Fixture tee" }),
  ).toBeEnabled();
});

it("blocks a mixed checkout until the unavailable SKU is removed", async () => {
  const withdrawn = {
    variant_id: "withdrawn", name: "Withdrawn jacket", size: "M",
    quantity: 1, unit_minor: 500, withdrawn: true,
  };
  const healthy = {
    variant_id: "healthy", name: "Available shirt", size: "L",
    quantity: 1, unit_minor: 850,
  };
  const request = jest.mocked(liveRequest);
  request.mockClear();
  request.mockImplementation(async (path) => {
    if (path === "/api/me") return { role: "customer", pilot_checkout: true } as never;
    if (path === "/api/cart") return [withdrawn, healthy] as never;
    if (path === "/api/checkout/preview") return {
      groups: [
        { checkout_group: "first", issue: "variant_unavailable", items: [withdrawn] },
        { checkout_group: "second", currency: "USD", subtotal_minor: 850,
          pickup_site: { id: "centre", name: "Collection centre" }, items: [healthy] },
      ],
    } as never;
    return [] as never;
  });

  const view = await render(<LiveCustomerGate><LiveBag /></LiveCustomerGate>);
  expect(await screen.findByText("This item is no longer available.")).toBeTruthy();
  const checkout = screen.getByRole("button", { name: "Continue to checkout" });
  expect(checkout).toBeDisabled();
  await view.rerender(<LiveCustomerGate><LiveCheckout /></LiveCustomerGate>);
  expect(await screen.findByText(/Combined checkout is unavailable/)).toBeTruthy();
  expect(screen.queryByText(/Check out group/)).toBeNull();
  expect(request.mock.calls.some(([path, method]) =>
    path === "/api/cart" && method && method !== "GET",
  )).toBe(false);
});

it("offers one bag refresh after an unconfirmed write and keeps the confirmed line", async () => {
  const request = jest.mocked(liveRequest);
  const line = {
    variant_id: "variant",
    name: "Published tee",
    size: "M",
    quantity: 1,
    unit_minor: 125,
  };
  request.mockImplementation(async (path, method) => {
    if (path === "/api/me") return { role: "customer" } as never;
    if (path === "/api/cart") {
      if (method === "PUT")
        throw new ApiFailure({ status: 503, mutation: true } as never);
      return [line] as never;
    }
    return [] as never;
  });
  await render(
    <LiveCustomerGate>
      <LiveBag />
    </LiveCustomerGate>,
  );
  expect(await screen.findByText("Published tee")).toBeTruthy();
  await fireEvent.press(
    screen.getByRole("button", { name: "Increase quantity" }),
  );
  await screen.findByText(/could not confirm the change/);
  expect(request).toHaveBeenCalledWith(
    "/api/cart",
    "PUT",
    { variantId: "variant", quantity: 2 },
    { headers: { "X-ShopSure-Cart-Quantity": "1" } },
  );
  expect(screen.getAllByRole("button", { name: "Refresh bag" })).toHaveLength(
    1,
  );
  expect(screen.getByText("Published tee")).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Refresh bag" }));
  expect(screen.queryByText(/could not confirm the change/)).toBeNull();
});

it("keeps the guest sign-in form open when Google returns without a session", async () => {
  mockGoogleEnabled = true;
  jest.mocked(beginGoogleSignIn).mockResolvedValue(undefined);
  jest.mocked(liveRequest).mockImplementation(async (path) => {
    if (path === "/api/me") throw new ApiFailure({ status: 401 });
    return [] as never;
  });
  function SignInProbe() {
    const shop = useLiveShop()!;
    return shop.guest ? (
      <Button title="Open sign in" onPress={() => shop.openSignIn()} />
    ) : (
      <Text>Signed-in customer</Text>
    );
  }
  await render(
    <LiveCustomerGate>
      <SignInProbe />
    </LiveCustomerGate>,
  );
  await fireEvent.press(await screen.findByRole("button", { name: "Open sign in" }));
  await fireEvent.press(screen.getByRole("button", { name: "Continue with Google" }));
  expect(
    await screen.findByText(
      "Google sign-in wasn't completed. Try again or sign in with email.",
    ),
  ).toBeTruthy();
  expect(screen.getByLabelText("Email")).toBeTruthy();
  expect(screen.queryByText("Signed-in customer")).toBeNull();
});

it("clears the previous customer's profile and bag across sign-out and sign-in", async () => {
  const auth = liveAuth!;
  let customer = "first";
  jest.mocked(signOutLiveSession).mockImplementation(async () => {
    customer = "";
  });
  jest.mocked(auth.signIn.email).mockImplementation(async () => {
    customer = "second";
    return { data: {} } as never;
  });
  jest.mocked(auth.getSession).mockImplementation(
    async () =>
      ({
        data: customer
          ? {
              user: {
                name: customer + " customer",
                email: customer + "@example.test",
              },
            }
          : null,
        error: null,
      }) as never,
  );
  jest.mocked(liveRequest).mockImplementation(async (path) => {
    if (path === "/api/me") {
      if (!customer) throw new ApiFailure({ status: 401 } as never);
      return { role: "customer" } as never;
    }
    if (path === "/api/cart")
      return [{ name: customer + " customer's item" }] as never;
    return [] as never;
  });
  function AccountProbe() {
    const shop = useLiveShop()!;
    return (
      <>
        <Text>{shop.bag.value?.[0]?.name}</Text>
        {shop.guest ? (
          <Button title="Open sign in" onPress={() => shop.openSignIn()} />
        ) : (
          <LiveAccount />
        )}
      </>
    );
  }
  await render(
    <LiveCustomerGate>
      <AccountProbe />
    </LiveCustomerGate>,
  );
  expect(await screen.findByText("first customer's item")).toBeTruthy();
  expect(await screen.findByText("first@example.test")).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Sign out" }));
  expect(screen.queryByText("first customer's item")).toBeNull();
  expect(screen.queryByText("first@example.test")).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "Open sign in" }));
  await fireEvent.changeText(
    screen.getByLabelText("Email"),
    "test@example.com",
  );
  await fireEvent.changeText(
    screen.getByLabelText("Password"),
    "test password",
  );
  await fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
  expect(await screen.findByText("second customer's item")).toBeTruthy();
  expect(await screen.findByText("second@example.test")).toBeTruthy();
  expect(screen.queryByText("first customer's item")).toBeNull();
  expect(screen.queryByText("first@example.test")).toBeNull();
});

it.each([
  { status: 200, committed: true, outcome: "succeeds" },
  { status: 0, committed: true, outcome: "commits and loses its response" },
  {
    status: 503,
    committed: true,
    outcome: "commits and receives a server error",
  },
  {
    status: 0,
    committed: false,
    outcome: "loses its connection before commit",
  },
])(
  "keeps the chosen product when account enrollment $outcome",
  async ({ status, committed }) => {
    const input = {
      name: "New Pilot Customer",
      email: "pilot-customer@example.test",
      password: "fixture-password",
      code: "fixture-enrollment-code",
    };
    const product = {
      id: "product",
      name: "Published pilot tee",
      price_minor: 125,
      image_key: null,
      variants: [{ id: "variant", size: "M", inStock: true }],
    };
    let registered = false;
    let signedIn = false;
    const signIn = jest.mocked(liveAuth!.signIn.email);
    signIn.mockClear();
    signIn.mockImplementation(async ({ email, password }) => {
      expect({ email, password }).toEqual({
        email: input.email,
        password: input.password,
      });
      if (!registered) return { data: null, error: { status: 401 } } as never;
      signedIn = true;
      return { data: {}, error: null } as never;
    });
    const request = jest.mocked(liveRequest);
    request.mockClear();
    request.mockImplementation(async (path, method, body) => {
      if (path === "/api/me") {
        if (!signedIn) throw new ApiFailure({ status: 401 } as never);
        return { role: "customer" } as never;
      }
      if (path === "/api/auth/registration") return { enabled: true } as never;
      if (path === "/api/auth/sign-up/email") {
        expect(method).toBe("POST");
        expect(body).toEqual(input);
        registered = committed;
        if (status !== 200) {
          throw new ApiFailure({ status, mutation: true } as never);
        }
        return { ok: true } as never;
      }
      if (path === "/api/catalogue/product") return product as never;
      if (path === "/api/catalogue") return [product] as never;
      if (path === "/api/cart" && method === "PUT") {
        return [{ variant_id: "variant", quantity: 1 }] as never;
      }
      return [] as never;
    });

    await render(
      <LiveCustomerGate>
        <LiveProductDetail />
      </LiveCustomerGate>,
    );
    await fireEvent.press(await screen.findByRole("button", { name: "M" }));
    await fireEvent.press(screen.getByRole("button", { name: "Add to bag" }));
    await fireEvent.press(
      await screen.findByRole("button", { name: "Create a pilot account" }),
    );
    await fireEvent.changeText(screen.getByLabelText("Name"), input.name);
    await fireEvent.changeText(screen.getByLabelText("Email"), input.email);
    await fireEvent.changeText(
      screen.getByLabelText("Password"),
      input.password,
    );
    await fireEvent.changeText(
      screen.getByLabelText("Enrollment code"),
      input.code,
    );
    await fireEvent.press(
      screen.getByRole("button", { name: "Create account" }),
    );

    expect(signIn).toHaveBeenCalledTimes(1);
    expect(
      request.mock.calls.filter(([path]) => path === "/api/auth/sign-up/email"),
    ).toHaveLength(1);
    expect(
      request.mock.calls.some(
        ([path, method]) => path === "/api/cart" && method === "PUT",
      ),
    ).toBe(false);
    if (!committed) {
      expect(
        await screen.findByText(/Account creation could not be confirmed/),
      ).toBeTruthy();
      expect(screen.getByLabelText("Enrollment code")).toBeTruthy();
      await fireEvent.press(
        screen.getByRole("button", { name: "Keep browsing" }),
      );
      expect(screen.getByText("Published pilot tee")).toBeTruthy();
      expect(screen.getByRole("button", { name: "Add to bag" })).toBeEnabled();
      return;
    }

    expect(screen.queryByLabelText("Enrollment code")).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Save to wishlist" }),
    ).toBeNull();
    expect(screen.getByText("Published pilot tee")).toBeTruthy();
    const addToBag = screen.getByRole("button", { name: "Add to bag" });
    expect(addToBag).toBeEnabled();
    await fireEvent.press(addToBag);
    expect(await screen.findByText("Bag Updated")).toBeTruthy();
    expect(request).toHaveBeenCalledWith(
      "/api/cart",
      "PUT",
      { variantId: "variant", quantity: 1 },
      { headers: { "X-ShopSure-Cart-Quantity": "0" } },
    );
  },
);

it("renders the public catalogue for guests without reading or writing the account bag", async () => {
  const request = jest.mocked(liveRequest);
  request.mockClear();
  request.mockImplementation(async (path) => {
    if (path === "/api/me") throw new ApiFailure({ status: 401 } as never);
    if (path === "/api/auth/registration") return { enabled: false } as never;
    if (path.startsWith("/api/catalogue"))
      return [
        {
          id: "public-product",
          name: "Published guest style",
          price_minor: 725,
          image_key: null,
          variants: [{ id: "variant", size: "M", inStock: true }],
        },
      ] as never;
    throw Error("Unexpected protected request: " + path);
  });
  function GuestProbe() {
    const shop = useLiveShop()!;
    return (
      <>
        <Text>{shop.catalogue.value?.[0]?.name}</Text>
        <Button
          title="Add variant"
          onPress={() => void shop.changeBag("variant", 1)}
        />
        <Button title="Refresh bag" onPress={() => void shop.refreshBag()} />
        <Button
          title="Open sign in"
          onPress={() => shop.openSignIn("Sign in to save your styles.")}
        />
      </>
    );
  }
  await render(
    <LiveCustomerGate>
      <GuestProbe />
    </LiveCustomerGate>,
  );
  expect(await screen.findByText("Published guest style")).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Add variant" }));
  await fireEvent.press(screen.getByRole("button", { name: "Refresh bag" }));
  await fireEvent.press(screen.getByRole("button", { name: "Open sign in" }));
  expect(await screen.findByLabelText("Email")).toBeTruthy();
  expect(
    screen.queryByRole("button", { name: "Create a pilot account" }),
  ).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "Keep browsing" }));
  expect(screen.queryByLabelText("Email")).toBeNull();
  expect(screen.getByText("Published guest style")).toBeTruthy();
  expect(
    request.mock.calls.every(
      ([path]) =>
        path === "/api/me" ||
        path === "/api/auth/registration" ||
        path.startsWith("/api/catalogue"),
    ),
  ).toBe(true);
});

it("features an in-stock listing at its current catalogue price in Shop", async () => {
  const request = jest.mocked(liveRequest);
  request.mockImplementation(async (path) => {
    if (path === "/api/me") throw new ApiFailure({ status: 401 } as never);
    if (path === "/api/catalogue?limit=12") return [
      { id: "unavailable", name: "Out of stock", price_minor: 100,
        image_key: "a", variants: [{ id: "a", inStock: false }] },
      { id: "available", name: "Market tote", price_minor: 725,
        image_key: "b", variants: [{ id: "b", inStock: true }] },
    ] as never;
    return [] as never;
  });
  await render(<LiveCustomerGate><LiveBrowse mode="home" /></LiveCustomerGate>);
  await fireEvent.press(await screen.findByRole("button", { name: /Shop picks.*Market tote.*7\.25/i }));
  expect(router.push).toHaveBeenCalledWith("/product/available");
  expect(screen.queryByRole("button", { name: "Bags" })).toBeNull();
});

it("offers live guest categories and continues filtered results with the server cursor", async () => {
  const request = jest.mocked(liveRequest);
  const products = Array.from({ length: 13 }, (_, index) => ({
    id: `bag-${index}`, name: `Market Bag ${index}`, price_minor: 725,
    image_key: null, variants: [{ id: `option-${index}`, size: null, inStock: true }],
  }));
  request.mockClear();
  request.mockImplementation(async (path) => {
    if (path === "/api/me") throw new ApiFailure({ status: 401 } as never);
    if (path === "/api/catalogue/categories") return ["Bags"] as never;
    if (path === "/api/catalogue?limit=12&category=Bags") return products.slice(0, 12) as never;
    if (path === "/api/catalogue?limit=12&category=Bags&after=bag-11") return products.slice(12) as never;
    return [] as never;
  });
  const categories = await render(<LiveCustomerGate><LiveBrowse mode="categories" /></LiveCustomerGate>);
  await fireEvent.press(await screen.findByRole("button", { name: "Bags" }));
  expect(await screen.findByText("13 styles")).toBeTruthy();
  expect(request.mock.calls.filter(([path]) => path === "/api/catalogue?limit=12&category=Bags&after=bag-11")).toHaveLength(1);
  request.mockClear();
  await categories.unmount();
  mockCatalogueCategory = "Bags";
  const screenComponent = jest.spyOn(nativeUi, "Screen");
  try {
    await render(<LiveCustomerGate><LiveBrowse mode="search" /></LiveCustomerGate>);
    await screen.findByText("12 styles shown");
    await act(async () => screenComponent.mock.lastCall![0].list!.onEndReached!());
    expect(await screen.findByText("13 styles found")).toBeTruthy();
    expect(screen.getByText("You've seen all matching styles.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Show more products" })).toBeNull();
    expect(request.mock.calls.filter(([path]) => path === "/api/catalogue?limit=12&category=Bags&after=bag-11")).toHaveLength(1);
  } finally {
    screenComponent.mockRestore();
    mockCatalogueCategory = undefined;
  }
});

it("retailer preview reads the actual published customer price without changing its base", async () => {
  const request = jest.mocked(liveRequest);
  request.mockClear();
  request.mockImplementation(async (path) => {
    if (path === "/api/me")
      return { role: "customer", pilot_retailer: true } as never;
    if (path === "/api/retailer/products")
      return [
        {
          id: "published",
          name: "Published fixture",
          base_minor: 125,
          active: true,
          variants: [],
          photo_keys: [],
        },
      ] as never;
    if (path === "/api/catalogue/published")
      return {
        id: "published",
        name: "Published fixture",
        price_minor: 199,
        image_key: null,
        variants: [],
      } as never;
    return [] as never;
  });
  await render(
    <LiveCustomerGate>
      <LiveRetailerStudio />
    </LiveCustomerGate>,
  );
  await fireEvent.press(
    await screen.findByRole("button", { name: "Manage Published fixture" }),
  );
  expect(await screen.findByText("US$1.99")).toBeTruthy();
  expect(screen.getByText("Retailer base price: US$1.25")).toBeTruthy();
  expect(
    request.mock.calls.every(([, method]) => !method || method === "GET"),
  ).toBe(true);
});

it("keeps an empty Studio scoped to the shop and refreshes newly assigned orders", async () => {
  let available = false;
  jest.mocked(liveRequest).mockImplementation(async (route) => {
    if (route === "/api/me") {
      return { role: "customer", pilot_retailer: true, pilot_studio_fulfilment: true } as never;
    }
    if (route === "/api/retailer/studio/orders") {
      const order = { id: "1234abcd-0000-4000-8000-000000000000", items: [{ name: "Shirt", quantity: 1 }], ready: false };
      return { orders: available ? [order] : [] } as never;
    }
    return [] as never;
  });
  await render(<LiveCustomerGate><LiveStudioOrders /></LiveCustomerGate>);
  expect(await screen.findByText("No open orders for this shop")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Mark ready for pickup" })).toBeNull();
  available = true;
  await fireEvent.press(screen.getByRole("button", { name: "Refresh orders" }));
  expect(await screen.findByText("Order 1234ABCD")).toBeTruthy();
  expect(screen.queryByText("No open orders for this shop")).toBeNull();
});

it("reconciles Studio readiness after an interrupted confirmation without repeating the write", async () => {
  const request = jest.mocked(liveRequest);
  const id = "a37f201d-0000-4000-8000-000000000000";
  const path = "/api/retailer/studio/orders";
  const item = { name: "Emerald Tailored Blazer", size: "M", colour: "Emerald", quantity: 1 };
  let ready = false;
  let saves = 0;
  request.mockImplementation(async (route, method) => {
    if (route === "/api/me") {
      return { role: "customer", pilot_retailer: true, pilot_studio_fulfilment: true } as never;
    }
    if (route === path) return { orders: [{ id, items: [item], ready }] } as never;
    if (route === path + "/" + id + "/readiness" && method === "POST") {
      saves += 1;
      ready = true;
      throw new ApiFailure({ status: 503, mutation: true } as never);
    }
    return [] as never;
  });
  await render(<LiveCustomerGate><LiveStudioOrders /></LiveCustomerGate>);
  expect(await screen.findByText("Order A37F201D")).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Mark ready for pickup" }));
  expect(await screen.findByText(/could not confirm readiness/)).toBeTruthy();
  expect(screen.getByRole("button", { name: "Mark ready for pickup" })).toBeDisabled();
  await fireEvent.press(screen.getByRole("button", { name: "Refresh orders" }));
  expect(await screen.findByText("Ready for ShopSure pickup")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Mark ready for pickup" })).toBeNull();
  expect(saves).toBe(1);
});

it("keeps Studio Orders reachable when the independent catalogue request fails", async () => {
  jest.mocked(liveRequest).mockImplementation(async (path) => {
    if (path === "/api/me") {
      return { role: "customer", pilot_retailer: true, pilot_studio_fulfilment: true } as never;
    }
    if (path === "/api/retailer/products") throw new Error("Catalogue connection lost.");
    if (path === "/api/retailer/studio/orders") return { orders: [] } as never;
    return [] as never;
  });
  await render(<LiveCustomerGate><LiveRetailerStudio /></LiveCustomerGate>);
  expect(await screen.findByText("Catalogue connection lost.")).toBeTruthy();
  await fireEvent.press(screen.getByRole("tab", { name: "Orders", exact: true }));
  expect(await screen.findByRole("button", { name: "Refresh orders" })).toBeEnabled();
});

it("uses the approved store, owned order and public listing in the connected Studio tabs", async () => {
  let salesAttempts = 0;
  jest.mocked(liveRequest).mockImplementation(async (path) => {
    if (path === "/api/me")
      return { role: "customer", pilot_retailer: true, pilot_studio_fulfilment: true } as never;
    if (path === "/api/retailer/application")
      return { shop_name: "Fixture studio", status: "approved" } as never;
    if (path === "/api/retailer/products")
      return [{ id: "fixture", name: "Fixture blazer", base_minor: 200,
        active: true, review_state: "published", photo_keys: [], variants: [] }] as never;
    if (path === "/api/retailer/studio/orders")
      return { orders: [{ id: "order", items: [{ name: "Fixture blazer", quantity: 1 }], ready: false }] } as never;
    if (path === "/api/retailer/studio/sales?days=7") return { days: [] } as never;
    if (path === "/api/retailer/studio/sales?days=30") {
      salesAttempts += 1;
      if (salesAttempts === 1) throw new Error("Synthetic connection failure");
      return { days: [{ day: "2026-12-06", orders: 2, gross_minor: "1725" }] } as never;
    }
    if (path === "/api/catalogue/fixture")
      return { id: "fixture", name: "Fixture blazer", image_key: null, price_minor: 325,
        variants: [{ id: "real-option", size: "M", colour: "Blue", inStock: true }] } as never;
    return [] as never;
  });
  await render(<LiveCustomerGate><LiveRetailerStudio initialTab="Overview" /></LiveCustomerGate>);
  expect(await screen.findByText("Fixture studio")).toBeTruthy();
  expect(await screen.findByText("1 awaiting readiness")).toBeTruthy();
  await fireEvent.press(screen.getByRole("tab", { name: "Insights" }));
  expect(await screen.findByRole("header", { name: "Insights" })).toBeTruthy();
  expect(await screen.findByText("No paid orders in this period")).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Last 30 days" }));
  expect(await screen.findByText("Sales activity could not be loaded.")).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Retry" }));
  expect(await screen.findByText("6 Dec 2026")).toBeTruthy();
  expect(screen.getByText("2 paid orders")).toBeTruthy();
  expect(screen.getAllByText("US$17.25")).toHaveLength(2);
  await fireEvent.press(screen.getByRole("tab", { name: "Store" }));
  expect(await screen.findByText("Approved retailer")).toBeTruthy();
  expect(screen.queryByText("Store settings")).toBeNull();
  expect(jest.mocked(liveRequest).mock.calls.some(([path]) => path === "/api/retailer/studio/store")).toBe(false);

  await fireEvent.press(screen.getByRole("tab", { name: "Products" }));
  await fireEvent.press(screen.getByRole("button", { name: "Preview Fixture blazer as a customer" }));
  expect(await screen.findByText("US$3.25")).toBeTruthy();
  expect(screen.getByText("Blue · M · In stock")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Add to bag" })).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "Back to products" }));
  expect(screen.getByRole("button", { name: "Manage Fixture blazer" })).toBeTruthy();
});

it("edits Store settings when the signed-in API offers them", async () => {
  const initial = { revision: null, description: "", pickup_notes: "", hours: Array(7).fill(null), collections: [] };
  const writes: unknown[] = [];
  jest.mocked(liveRequest).mockImplementation(async (path, method, body) => {
    if (path === "/api/me")
      return { role: "customer", pilot_retailer: true, studio_store_settings: true } as never;
    if (path === "/api/retailer/application")
      return { shop_name: "Fixture studio", status: "approved" } as never;
    if (path === "/api/retailer/studio/store") {
      if (method === "PUT") {
        writes.push(body);
        return { ...initial, description: "Verified studio description", revision: "test-revision" } as never;
      }
      return initial as never;
    }
    return [] as never;
  });
  await render(<LiveCustomerGate><LiveRetailerStudio initialTab="Store" /></LiveCustomerGate>);
  await fireEvent.press(screen.getByRole("button", { name: "Store details" }));
  const description = await screen.findByLabelText("Private business description");
  expect(screen.queryByRole("button", { name: /Publish storefront/i })).toBeNull();
  await fireEvent.changeText(description, "Verified studio description");
  await fireEvent.press(screen.getByRole("button", { name: "Save store settings" }));
  expect(await screen.findByText("Store settings saved.")).toBeTruthy();
  expect(writes).toEqual([{ ...initial, description: "Verified studio description" }]);
});

it("confirms shop closure, retains Studio on a conflict and returns to Me after success", async () => {
  const writes: unknown[] = [];
  jest.mocked(liveRequest).mockImplementation(async (path, method, body) => {
    if (path === "/api/me") return { role: "customer", pilot_retailer: true } as never;
    if (path === "/api/retailer/application") return {
      id: "fixture-shop", revision: "fixture-revision", shop_name: "Fixture studio",
      status: "approved", shop_closure_available: true,
    } as never;
    if (path === "/api/retailer/application/fixture-shop/close" && method === "POST") {
      writes.push(body);
      if (writes.length === 1) throw new ApiFailure({
        status: 409, code: "shop_has_open_orders", message: "Open orders",
      } as never);
      return { closed: true } as never;
    }
    return [] as never;
  });
  await render(<LiveCustomerGate><LiveRetailerStudio initialTab="Store" /></LiveCustomerGate>);
  const closeShop = () => screen.findByRole("button", { name: "Close this shop" });
  const confirm = () => screen.getByRole("button", { name: "Confirm shop closure" });
  const closeButton = await closeShop();
  const buttons = screen.getAllByRole("button");
  expect(buttons.indexOf(closeButton)).toBeGreaterThan(
    buttons.indexOf(screen.getByRole("button", { name: "Customer Area" })),
  );
  await fireEvent.press(closeButton);
  await fireEvent.press(screen.getByRole("button", { name: "Keep shop open" }));
  expect(writes).toEqual([]);
  await fireEvent.press(await closeShop());
  await fireEvent.press(confirm());
  expect(await screen.findByText("Finish or hand off open orders before closing this shop.")).toBeTruthy();
  expect(router.dismissTo).not.toHaveBeenCalled();
  await fireEvent.press(confirm());
  expect(router.dismissTo).toHaveBeenCalledWith("/(tabs)/profile");
  expect(writes).toEqual([{ revision: "fixture-revision" }, { revision: "fixture-revision" }]);
});

it("clears Studio order details when retailer approval is withdrawn", async () => {
  jest.mocked(liveRequest).mockImplementation(async (path, method) => {
    if (path === "/api/me") {
      return { role: "customer", pilot_retailer: true, pilot_studio_fulfilment: true } as never;
    }
    if (path === "/api/retailer/studio/orders") {
      return { orders: [{ id: "new-order", ready: false, items: [
        { name: "Emerald Tailored Blazer", quantity: 1 },
      ] }] } as never;
    }
    if (method === "POST" && path.endsWith("/readiness")) {
      throw new ApiFailure({
        status: 403,
        code: "retailer_approval_required",
        message: "Retailer approval is required.",
      } as never);
    }
    return [] as never;
  });
  await render(<LiveCustomerGate><LiveStudioOrders /></LiveCustomerGate>);
  await fireEvent.press(await screen.findByRole("button", { name: "Mark ready for pickup" }));
  expect(await screen.findByText("Retailer approval is required.")).toBeTruthy();
  expect(screen.queryByText(/Emerald Tailored Blazer/)).toBeNull();
  expect(screen.queryByRole("button", { name: "Mark ready for pickup" })).toBeNull();
});

it.each([
  ["Create an account", "email-signup", "Verify and create account", "Your account is ready. Sign in to continue.", false],
  ["Create an account", "email-signup", "Verify and create account", "Your account is ready. Sign in to continue.", true],
  ["Forgot password?", "email-recovery", "Save new password", "Password updated. Sign in with your new password.", false],
] as const)("uses a six-digit email code from %s (%#)", async (action, flow, submit, success, detailed) => {
  jest.mocked(liveRequest).mockImplementation(async (path) => {
    if (path === "/api/me") throw new ApiFailure({ status: 401 } as never);
    if (path === "/api/auth/registration") {
      return { enabled: false, emailCode: true, contactDetails: detailed } as never;
    }
    return [] as never;
  });
  const details = {
    first_name: "Fixture",
    surname: "Guest",
    residential_address: "Test address, Harare",
    phone: "+263 712 345 678",
  };
  const access = jest.mocked(submitEmailAccess);
  access.mockClear().mockResolvedValue({ ok: true });
  function Guest() {
    const shop = useLiveShop()!;
    return <Button title="Open sign in" onPress={() => shop.openSignIn("Sign in to ShopSure.")} />;
  }
  await render(<LiveCustomerGate><Guest /></LiveCustomerGate>);
  await fireEvent.press(await screen.findByRole("button", { name: "Open sign in" }));
  await fireEvent.press(await screen.findByRole("button", { name: action }));
  await fireEvent.changeText(screen.getByLabelText("Email"), "guest@example.invalid");
  if (detailed) {
    for (const [field, value] of [
      ["First name", details.first_name],
      ["Surname", details.surname],
      ["Residential address", details.residential_address],
      ["Phone number", details.phone],
    ]) {
      await fireEvent.changeText(screen.getByLabelText(field), value);
    }
  }
  await fireEvent.press(screen.getByRole("button", { name: "Send email code" }));
  await fireEvent.changeText(await screen.findByLabelText("Six-digit code"), "048392");
  if (flow === "email-signup" && !detailed) await fireEvent.changeText(screen.getByLabelText("Name"), "Fixture Guest");
  await fireEvent.changeText(screen.getByLabelText("Password"), "fixture-password-only");
  await fireEvent.press(screen.getByRole("button", { name: submit }));
  expect(await screen.findByText(success)).toBeTruthy();
  expect(access.mock.calls).toEqual([
    [flow, "request", { email: "guest@example.invalid" }],
    [flow, "confirm", {
      email: "guest@example.invalid",
      code: "048392",
      password: "fixture-password-only",
      ...(detailed && { details }),
      ...(flow === "email-signup" && !detailed && { name: "Fixture Guest" }),
    }],
  ]);
});

it("clears the previous email address from the sign-in form after sign-out", async () => {
  let signedIn = false;
  jest.mocked(liveAuth!.signIn.email).mockImplementation(async () => {
    signedIn = true;
    return { data: {}, error: null } as never;
  });
  jest.mocked(signOutLiveSession).mockImplementation(async () => {
    signedIn = false;
  });
  jest.mocked(liveRequest).mockImplementation(async (path) => {
    if (path === "/api/me") {
      if (!signedIn) throw new ApiFailure({ status: 401 } as never);
      return { role: "customer" } as never;
    }
    return [] as never;
  });
  function Probe() {
    const shop = useLiveShop()!;
    return shop.guest ? (
      <Button title="Open sign in" onPress={() => shop.openSignIn()} />
    ) : (
      <Button title="Sign out" onPress={() => void shop.signOut()} />
    );
  }
  await render(
    <LiveCustomerGate>
      <Probe />
    </LiveCustomerGate>,
  );
  await fireEvent.press(await screen.findByRole("button", { name: "Open sign in" }));
  await fireEvent.changeText(screen.getByLabelText("Email"), "first@example.invalid");
  await fireEvent.changeText(screen.getByLabelText("Password"), "fixture-password-only");
  await fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
  await fireEvent.press(await screen.findByRole("button", { name: "Sign out" }));
  await fireEvent.press(await screen.findByRole("button", { name: "Open sign in" }));
  expect(screen.getByLabelText("Email").props.value).toBe("");
});
