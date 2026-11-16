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
import { nativeSeed } from "@shopsure/core/demo/native.js";
let mockState: any;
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
  useLocalSearchParams: () => ({ id: "tailored-blazer" }),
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
beforeEach(() => {
  mockState = nativeSeed(1800000000000);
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
  await render(<Scanner purpose="Customer collection credential" onCode={code} />);
  await fireEvent.changeText(screen.getByLabelText("Manual credential"), "wrong");
  await fireEvent.press(screen.getByText("Verify manual code"));
  await screen.findByText("Wrong credential type");
  await fireEvent.changeText(screen.getByLabelText("Manual credential"), "right");
  await fireEvent.press(screen.getByText("Verify manual code"));
  await waitFor(() => expect(code).toHaveBeenLastCalledWith("right"));
});
