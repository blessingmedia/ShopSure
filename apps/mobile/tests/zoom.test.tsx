import React from "react";
import { Animated } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { GestureHandlerRootView, State } from "react-native-gesture-handler";
import {
  fireGestureHandler,
  getByGestureTestId,
} from "react-native-gesture-handler/jest-utils";
import { ZoomPhoto } from "../src/zoom";
jest.mock("expo-image", () => ({ Image: require("react-native").View }));
jest.mock("../src/state", () => ({ useOptionalDemo: () => null }));

test("native pinch accumulates zoom, clamps both limits and works with reset controls", async () => {
  await render(
    <GestureHandlerRootView>
      <ZoomPhoto name="clean-blazer.webp" />
    </GestureHandlerRootView>,
  );
  const pinch = (scale: number) =>
    act(() =>
      fireGestureHandler(getByGestureTestId("product-photo-pinch"), [
        { state: State.BEGAN, scale: 1, numberOfPointers: 2 },
        { state: State.ACTIVE, scale: 1, numberOfPointers: 2 },
        { state: State.ACTIVE, scale, numberOfPointers: 2 },
        { state: State.END, scale, numberOfPointers: 2 },
      ]),
    );
  await pinch(2);
  expect(screen.getByText(/200%/)).toBeTruthy();
  await pinch(3);
  expect(screen.getByText(/400%/)).toBeTruthy();
  await pinch(0.1);
  expect(screen.getByText(/100%/)).toBeTruthy();
  await fireEvent.press(screen.getByText("Zoom in"));
  expect(screen.getByText(/150%/)).toBeTruthy();
  await fireEvent.press(screen.getByText("Reset zoom"));
  expect(screen.getByText(/100%/)).toBeTruthy();
  await fireEvent(
    screen.getByLabelText("Product photo zoom"),
    "accessibilityAction",
    { nativeEvent: { actionName: "increment" } },
  );
  expect(screen.getByText(/150%/)).toBeTruthy();
});

test("an enlarged photograph pans sideways within its bounds and reset recentres it", async () => {
  // Native-driver transforms are not painted by Jest; verify the bounded
  // committed value here and inspect real movement in the device screenshots.
  const updates = jest.spyOn(Animated.Value.prototype, "setValue");
  await render(
    <GestureHandlerRootView>
      <ZoomPhoto name="clean-blazer.webp" />
    </GestureHandlerRootView>,
  );
  await fireEvent(screen.getByLabelText("Product photo zoom"), "layout", {
    nativeEvent: { layout: { width: 360, height: 600 } },
  });
  await fireEvent.press(screen.getByText("Zoom in"));
  await act(() =>
    fireGestureHandler(getByGestureTestId("product-photo-pan"), [
      { state: State.BEGAN, translationX: 0, translationY: 0 },
      { state: State.ACTIVE, translationX: 0, translationY: 0 },
      { state: State.ACTIVE, translationX: 200, translationY: 0 },
      { state: State.END, translationX: 200, translationY: 0 },
    ]),
  );
  expect(updates).toHaveBeenCalledWith(90);
  updates.mockClear();
  await fireEvent.press(screen.getByText("Reset zoom"));
  expect(updates).toHaveBeenCalledWith(0);
  expect(screen.getByText(/100%/)).toBeTruthy();
  updates.mockRestore();
});
