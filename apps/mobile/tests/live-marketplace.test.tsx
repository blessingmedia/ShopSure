import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";

jest.mock("better-auth/client", () => ({
  createAuthClient: () => ({ getCookie: () => "fixture=session" }),
}));
jest.mock("@better-auth/expo/client", () => ({ expoClient: () => ({}) }));

const product = {
  id: "published-item",
  name: "Cotton tee",
  price_minor: 725,
  variants: [
    { id: "size-m", size: "M", inStock: true },
    { id: "size-l", size: "L", inStock: false },
  ],
};

const originalFetch = global.fetch;
const originalApiUrl = process.env.EXPO_PUBLIC_API_URL;

beforeAll(() => {
  process.env.EXPO_PUBLIC_API_URL = "https://api.example.test";
});

afterAll(() => {
  global.fetch = originalFetch;
  if (originalApiUrl === undefined) delete process.env.EXPO_PUBLIC_API_URL;
  else process.env.EXPO_PUBLIC_API_URL = originalApiUrl;
});

it("reads a live catalogue and checks persisted bag contents before recovering an uncertain write", async () => {
  const { LiveMarketplace } = require("../src/live-marketplace");
  let quantity = 0;
  const bag = () =>
    quantity
      ? [
          {
            variant_id: "size-m",
            name: "Cotton tee",
            size: "M",
            quantity,
            unit_minor: 725,
          },
        ]
      : [];
  const request = jest.fn(async (url: string, options: RequestInit) => {
    const path = new URL(url).pathname;
    let data: unknown;
    if (path === "/api/me") data = { role: "customer" };
    else if (path === "/api/catalogue") data = [product];
    else if (path === "/api/orders") data = [];
    else if (path === "/api/cart" && options.method === "PUT") {
      expect(options.headers).toMatchObject({
        Cookie: "fixture=session",
        "X-ShopSure-Request": "1",
      });
      expect(JSON.parse(String(options.body))).toEqual({
        variantId: "size-m",
        quantity: 1,
      });
      quantity = 1;
      throw new TypeError("Connection lost before response");
    } else if (path === "/api/cart") data = bag();
    else throw new Error("Unexpected request " + path);
    return {
      ok: true,
      status: 200,
      headers: { get: () => null },
      json: async () => data,
    } as unknown as Response;
  });
  global.fetch = request as unknown as typeof fetch;

  await render(<LiveMarketplace />);
  await fireEvent.press(
    await screen.findByRole("button", { name: "Cotton tee · $7.25" }),
  );
  expect(screen.getByText("Size L · Out of stock")).toBeTruthy();
  const add = screen.getByRole("button", { name: "Add size M to bag" });
  expect(
    screen.getByRole("button", { name: "Add size L to bag" }),
  ).toBeDisabled();
  await fireEvent.press(add);
  await screen.findByText(/could not confirm the bag change/i);
  expect(add).toBeDisabled();
  expect(screen.queryByText("Bag updated.")).toBeNull();
  expect(screen.queryByText("1 × Cotton tee · M · $7.25")).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "Refresh" }));
  expect(await screen.findByText("1 × Cotton tee · M · $7.25")).toBeTruthy();
  expect(
    request.mock.calls.filter(([, options]) => options.method === "PUT"),
  ).toHaveLength(1);
});
