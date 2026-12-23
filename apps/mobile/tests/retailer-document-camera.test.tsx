import React from "react";
import { AppState } from "react-native";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { RetailerDocumentCamera } from "../src/retailer-document-camera";

const mockPermission = { granted: true, canAskAgain: true };
const mockAsk = jest.fn();
const mockGet = jest.fn();
const mockDelete = jest.fn();
const mockShot = jest.fn();
const mockResize = jest.fn();
const mockBytes = new ArrayBuffer(24);

jest.mock("expo-camera", () => {
  const React = require("react");
  const { Pressable, Text } = require("react-native");
  return {
    useCameraPermissions: () => [mockPermission, mockAsk, mockGet],
    CameraView: React.forwardRef((props: any, ref: any) => {
      React.useImperativeHandle(ref, () => ({ takePictureAsync: mockShot }));
      return (
        <Pressable accessibilityRole="button" onPress={props.onCameraReady}>
          <Text>Camera ready</Text>
        </Pressable>
      );
    }),
  };
});
jest.mock("expo-image", () => ({ Image: require("react-native").View }));
jest.mock("expo-file-system", () => ({
  File: class {
    size = 24;
    async arrayBuffer() {
      return mockBytes;
    }
  },
}));
jest.mock("expo-image-manipulator", () => ({
  SaveFormat: { JPEG: "jpeg" },
  ImageManipulator: {
    manipulate: () => ({
      resize: mockResize,
      renderAsync: async () => ({
        saveAsync: async () => ({ uri: "file:///preview.jpg" }),
      }),
    }),
  },
}));
jest.mock("../src/customer-photo", () => ({
  discardCustomerPhoto: (uri: string) => mockDelete(uri),
}));

beforeEach(() => {
  jest.clearAllMocks();
  AppState.currentState = "active";
  mockPermission.granted = true;
  mockPermission.canAskAgain = true;
  mockAsk.mockResolvedValue(mockPermission);
  mockGet.mockResolvedValue(mockPermission);
});

it("preserves portrait content and supports preview, retake, confirm and temporary file cleanup", async () => {
  mockShot.mockResolvedValue({
    uri: "file:///capture.jpg",
    width: 2400,
    height: 3200,
  });
  const upload = jest.fn().mockResolvedValue(undefined);
  const { unmount } = await render(
    <RetailerDocumentCamera
      passport
      uploading={false}
      notice=""
      onClose={jest.fn()}
      onConfirm={upload}
    />,
  );
  expect(screen.getByText(/passport details page/)).toBeTruthy();
  expect(screen.getByRole("button", { name: "Take photo" })).toBeDisabled();
  await fireEvent.press(screen.getByRole("button", { name: "Camera ready" }));
  await fireEvent.press(screen.getByRole("button", { name: "Take photo" }));
  expect(
    await screen.findByLabelText("Captured identity document preview"),
  ).toBeTruthy();
  expect(mockResize).toHaveBeenCalledWith({ height: 2000 });
  expect(mockDelete).toHaveBeenCalledWith("file:///capture.jpg");
  await fireEvent.press(screen.getByRole("button", { name: "Retake photo" }));
  expect(mockDelete).toHaveBeenCalledWith("file:///preview.jpg");
  await fireEvent.press(screen.getByRole("button", { name: "Camera ready" }));
  await fireEvent.press(screen.getByRole("button", { name: "Take photo" }));
  await fireEvent.press(
    await screen.findByRole("button", { name: "Confirm photo" }),
  );
  expect(upload).toHaveBeenCalledWith({ mime: "image/jpeg", bytes: mockBytes });
  await unmount();
  expect(mockDelete).toHaveBeenLastCalledWith("file:///preview.jpg");
});

it("offers permission recovery with no gallery fallback", async () => {
  mockPermission.granted = false;
  const props = {
    passport: false,
    uploading: false,
    notice: "",
    onClose: jest.fn(),
    onConfirm: jest.fn(),
  };
  const result = await render(<RetailerDocumentCamera {...props} />);
  expect(screen.queryByRole("button", { name: "Take photo" })).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "Allow camera" }));
  expect(mockAsk).toHaveBeenCalledTimes(1);
  mockPermission.canAskAgain = false;
  await result.rerender(<RetailerDocumentCamera {...props} />);
  expect(
    screen.getByRole("button", { name: "Open camera settings" }),
  ).toBeTruthy();
  expect(screen.queryByText(/gallery/i)).toBeNull();
});
