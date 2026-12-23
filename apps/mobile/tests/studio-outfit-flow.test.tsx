import { State } from "react-native-gesture-handler";
import {
  fireGestureHandler,
  getByGestureTestId,
} from "react-native-gesture-handler/jest-utils";
import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { LiveStudioOutfits } from "../src/live-studio-outfits";
jest.mock("expo-sqlite/kv-store", () => {
  const entries = new Map<string, string>();
  return {
    getItemSync: (k: string) => entries.get(k),
    setItemSync: (k: string, v: string) => entries.set(k, v),
    removeItemSync: (k: string) => entries.delete(k),
  };
});
jest.mock("expo-crypto", () => ({ randomUUID: () => "stable" }));
jest.mock("../src/live-api", () => ({
  apiOrigin: "https://qa.example",
  liveAuth: { getCookie: () => "" },
}));
jest.mock("../src/studio-overview", () => ({ StudioHeader: () => null }));
jest.mock("../src/catalog", () => ({
  IconAction: ({ label, onPress, disabled }: any) => {
    const { Button } = require("react-native");
    return <Button title={label} disabled={disabled} onPress={onPress} />;
  },
}));
jest.mock("react-native-safe-area-context", () => ({
  SafeAreaView: require("react-native").View,
  useSafeAreaInsets: () => ({ top: 0, left: 0, right: 0, bottom: 0 }),
}));
jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
const pieces = Array.from({ length: 7 }, (_, i) => ({
  id: String(i),
  name: "Piece " + i,
  image_key: null,
  photo_keys: [],
  available: true,
  retailer_id: i % 2 ? "b" : "a",
  seller_name: i % 2 ? "Beta" : "Alpha",
  price_minor: 1000 + i * 100,
}));
const request = jest.fn(async (path: string, method: string, input: any) => {
  if (path.includes("/products?")) return { items: pieces, next: null };
  if (method === "POST")
    return {
      id: input.id,
      title: input.title,
      items: [],
      revision: "first",
      state: "draft",
      photo: null,
    };
  if (method === "PUT")
    return {
      id: "stable",
      title: input.title,
      items: input.items.map((v: any) => ({
        ...v,
        product: pieces[Number(v.product_id)],
      })),
      revision: "next",
      state: "draft",
      photo: null,
    };
  return { items: [], next: null };
});
const press = async (name: string) =>
  fireEvent.press(await screen.findByRole("button", { name }));
function mount(scope: string) {
  return render(
    <LiveStudioOutfits
      scope={scope}
      onBack={jest.fn()}
      request={request as never}
    />,
  );
}
it("restores only this account's selection, enforces six pieces, replaces one and saves by revision", async () => {
  const first = await mount("first");
  await press("Piece 0");
  expect(screen.getByRole("button", { name: "Add 1 piece" })).toBeDisabled();
  await first.unmount();
  const other = await mount("other");
  expect(
    await screen.findByRole("button", { name: "Add 0 pieces" }),
  ).toBeDisabled();
  await other.unmount();
  await mount("first");
  for (let i = 1; i <= 6; i++) await press("Piece " + i);
  expect(screen.getByText(/Six pieces selected/)).toBeTruthy();
  await press("Add 6 pieces");
  expect(screen.getByText(/US\$75 total/)).toBeTruthy();
  await act(() =>
    fireGestureHandler(getByGestureTestId("piece-pan-0"), [
      { state: State.BEGAN, translationY: 0 },
      { state: State.ACTIVE, translationY: 40 },
      { state: State.END, translationY: 70 },
    ]),
  );
  expect(
    screen.getAllByLabelText(/^Reorder Piece/)[0].props.accessibilityLabel,
  ).toBe("Reorder Piece 1");
  await press("Undo last change");
  await press("Options for Piece 1");
  await press("Replace piece");
  await press("Piece 6");
  await press("Use Piece 6");
  expect(screen.getByText(/US\$80 total/)).toBeTruthy();
  await fireEvent.changeText(
    screen.getByLabelText("Outfit name"),
    "Six pieces",
  );
  await press("Choose cover photo");
  expect(
    await screen.findByRole("button", { name: "Choose from gallery" }),
  ).toBeTruthy();
  expect(request.mock.calls.filter(([, m]) => m === "POST")).toHaveLength(1);
  const save = request.mock.calls.find(([, m]) => m === "PUT")!;
  expect(save[2].revision).toBe("first");
  expect(save[2].items.map((v: any) => v.product_id)).toEqual([
    "0",
    "6",
    "2",
    "3",
    "4",
    "5",
  ]);
});
