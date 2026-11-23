import React, { useEffect } from "react";
import { Text } from "react-native";
import {
  fireEvent,
  render,
  screen,
  act,
  within,
} from "@testing-library/react-native";
import { ApiFailure } from "@shopsure/core/services/api-request.js";
import { router } from "expo-router";
import { liveAuth, liveRequest } from "../src/live-api";
import { LiveCustomerGate, useLiveShop } from "../src/live-shop";
import { LiveBag, LiveOrders, LiveProductDetail } from "../src/live-screens";
import { Button } from "../src/ui";

jest.mock("expo-router", () => ({
  router: { push: jest.fn() },
  useLocalSearchParams: () => ({ id: "product" }),
}));

jest.mock("react-native-safe-area-context", () => ({
  SafeAreaView: require("react-native").View,
}));

jest.mock("../src/live-api", () => ({
  liveRequest: jest.fn(),
  liveAuth: { signOut: jest.fn(), signIn: { email: jest.fn() } },
}));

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

it("shows confirmed product bag feedback outside the scrollable detail", async () => {
  jest.mocked(liveRequest).mockImplementation(async (path, method) => {
    if (path === "/api/me") return { role: "customer" } as never;
    if (path === "/api/catalogue/product") {
      return {
        id: "product",
        name: "Published tee",
        price_minor: 125,
        image_key: null,
        variants: [{ id: "variant", size: "M", inStock: true }],
      } as never;
    }
    if (path === "/api/cart" && method === "PUT")
      return [{ variant_id: "variant", quantity: 1 }] as never;
    return [] as never;
  });
  await render(
    <LiveCustomerGate>
      <LiveProductDetail />
    </LiveCustomerGate>,
  );
  await fireEvent.press(await screen.findByRole("button", { name: "M" }));
  expect(screen.queryByText("Bag updated.")).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "Add to bag" }));
  expect(await screen.findByText("Bag updated.")).toBeTruthy();
  const footer = screen.getByRole("button", { name: "Add to bag" }).parent;
  expect(footer).not.toBeNull();
  expect(within(footer!).getByText("Bag updated.")).toBeTruthy();
  expect(within(footer!).getByRole("button", { name: "View bag" })).toBeTruthy();
});

it("opens the selected order detail from the live order history", async () => {
  const id = "d0000000-0000-4000-8000-000000000002";
  jest.mocked(liveRequest).mockImplementation(async (path) => {
    if (path === "/api/me") return { role: "customer" } as never;
    if (path === "/api/orders")
      return [{ id, status: "ready_for_pickup", total_minor: 125 }] as never;
    return [] as never;
  });
  await render(
    <LiveCustomerGate>
      <LiveOrders />
    </LiveCustomerGate>,
  );
  await fireEvent.press(
    await screen.findByRole("button", { name: "View order d0000000" }),
  );
  expect(router.push).toHaveBeenCalledWith({
    pathname: "/order/[id]",
    params: { id },
  });
});

it("renders confirmed catalogue and bag despite an unrelated orders failure and blocks a duplicate ambiguous write", async () => {
  const request = jest.mocked(liveRequest);
  let failOrders!: (error: Error) => void;
  let writes = 0;
  let cart: object[] = [];
  request.mockImplementation(async (path, method) => {
    if (path === "/api/me") return { role: "customer" } as never;
    if (path.startsWith("/api/catalogue"))
      return [{ name: "Published tee" }] as never;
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

it("clears the previous customer's bag across sign-out and sign-in", async () => {
  const auth = liveAuth!;
  let customer = "first";
  jest.mocked(auth.signOut).mockImplementation(async () => {
    customer = "";
    return { data: {} } as never;
  });
  jest.mocked(auth.signIn.email).mockImplementation(async () => {
    customer = "second";
    return { data: {} } as never;
  });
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
        <Button title="Sign out" onPress={() => void shop.signOut()} />
      </>
    );
  }
  await render(
    <LiveCustomerGate>
      <AccountProbe />
    </LiveCustomerGate>,
  );
  expect(await screen.findByText("first customer's item")).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Sign out" }));
  expect(screen.queryByText("first customer's item")).toBeNull();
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
  expect(screen.queryByText("first customer's item")).toBeNull();
});
