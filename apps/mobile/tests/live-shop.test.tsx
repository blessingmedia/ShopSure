import React, { useEffect } from "react";
import { Text } from "react-native";
import { fireEvent, render, screen, act } from "@testing-library/react-native";
import { ApiFailure } from "@shopsure/core/services/api-request.js";
import { liveRequest } from "../src/live-api";
import { LiveCustomerGate, useLiveShop } from "../src/live-shop";
import { LiveBag } from "../src/live-screens";
import { Button } from "../src/ui";

jest.mock("react-native-safe-area-context", () => ({
  SafeAreaView: require("react-native").View,
}));

jest.mock("../src/live-api", () => ({
  liveRequest: jest.fn(),
  liveAuth: { signOut: async () => ({ data: {} }) },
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
