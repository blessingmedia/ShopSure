import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { StudioGallery, ArrangePhotos } from "../src/studio-gallery";
import Storage from "expo-sqlite/kv-store";
jest.mock("expo-sqlite/kv-store", () => ({
  getItemSync: jest.fn(),
  setItemSync: jest.fn(),
}));
jest.mock("expo-image-manipulator", () => ({
  SaveFormat: { WEBP: "webp" },
  manipulateAsync: async () => ({ uri: "test.webp", width: 400, height: 400 }),
}));
jest.mock("expo-file-system", () => ({
  File: class {
    size = 2000;
    async arrayBuffer() {
      return new ArrayBuffer(1);
    }
  },
}));
jest.mock("../src/customer-photo", () => ({ discardCustomerPhoto: jest.fn() }));
jest.mock("../src/catalog", () => ({
  IconAction: ({ label, onPress, disabled }: any) => {
    const { Button } = require("react-native");
    return <Button title={label} disabled={disabled} onPress={onPress} />;
  },
}));
const asset = { uri: "front", width: 400, height: 400 };
const press = async (name: string) =>
  fireEvent.press(await screen.findByRole("button", { name }));
it("commits a pinch once, cancels interrupted gestures and preserves undo and redo", async () => {
  const dragging = jest.fn();
  const ready = jest.fn();
  await render(
    <StudioGallery
      scope="qa"
      step="1 of 3"
      actions={null}
      viewport={600}
      back={jest.fn()}
      asset={asset}
      storageFailed={jest.fn()}
      disabled={false}
      dragging={dragging}
      ready={ready}
    />,
  );
  const surface = () => screen.findByLabelText("Drag to move, pinch to resize");
  const event = (span: number) => ({
    nativeEvent: {
      touches: [-1, 1].map((i) => ({
        pageX: 200 + i * span,
        locationX: 200 + i * span,
        pageY: 200,
        locationY: 200,
      })),
    },
  });
  const target = await surface();
  await fireEvent(target, "responderGrant", event(50));
  await fireEvent(target, "responderMove", event(75));
  expect(screen.getByText("150%")).toBeTruthy();
  await fireEvent(target, "responderTerminate");
  expect(screen.getByText("100%")).toBeTruthy();
  await fireEvent(target, "responderGrant", event(50));
  await fireEvent(target, "responderMove", event(60));
  await fireEvent(target, "responderMove", event(75));
  await fireEvent(target, "responderRelease");
  await surface();
  expect(dragging).toHaveBeenLastCalledWith(false);
  expect(Storage.setItemSync).toHaveBeenCalledTimes(2);
  expect(ready).toHaveBeenLastCalledWith(
    expect.objectContaining({ mime: "image/webp" }),
  );
  await press("Undo");
  expect(screen.getByText("100%")).toBeTruthy();
  await press("Redo");
  expect(screen.getByText("150%")).toBeTruthy();
  await press("Background");
  for (const name of [
    "Original",
    "Colour",
    "Slate",
    "Blush",
    "Dusk",
    "Sage",
    "Sand",
  ])
    expect(screen.getByRole("button", { name })).toBeTruthy();
});
it("removes the visible image after the previously selected image has gone", async () => {
  const views = [asset, { ...asset, uri: "side" }, { ...asset, uri: "back" }];
  function Gallery() {
    const [assets, set] = React.useState(views);
    return (
      <ArrangePhotos
        assets={assets}
        change={set}
        viewport={600}
        disabled={false}
        cover
      />
    );
  }
  await render(<Gallery />);
  await fireEvent(screen.getByLabelText("Select image 2"), "accessibilityTap");
  await press("Remove");
  expect(screen.getByText(/1 of 2/)).toBeTruthy();
  await press("Remove");
  expect(screen.getByText(/1 of 1/)).toBeTruthy();
  await press("Undo");
  expect(screen.getByText(/1 of 2/)).toBeTruthy();
});
