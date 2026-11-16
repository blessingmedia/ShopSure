import {
  selectCustomerPhoto,
  discardCustomerPhoto,
} from "../src/customer-photo";
import * as Picker from "expo-image-picker";
import { File } from "expo-file-system";
jest.mock("expo-image-picker", () => ({
  requestCameraPermissionsAsync: jest.fn(),
  requestMediaLibraryPermissionsAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));
const remove = jest.fn();
jest.mock("expo-file-system", () => ({
  Paths: { cache: { uri: "file:///app/cache/" } },
  File: jest.fn(),
}));
beforeEach(() => {
  jest.clearAllMocks();
  (File as unknown as jest.Mock).mockImplementation(() => ({
    exists: true,
    delete: remove,
  }));
});
test("camera denial does not open the camera", async () => {
  (Picker.requestCameraPermissionsAsync as jest.Mock).mockResolvedValue({
    granted: false,
  });
  await expect(selectCustomerPhoto("camera")).rejects.toThrow(/camera access/i);
  expect(Picker.launchCameraAsync).not.toHaveBeenCalled();
});
test("picker cancellation returns no preview and requests native crop", async () => {
  (Picker.requestMediaLibraryPermissionsAsync as jest.Mock).mockResolvedValue({
    granted: true,
  });
  (Picker.launchImageLibraryAsync as jest.Mock).mockResolvedValue({
    canceled: true,
  });
  await expect(selectCustomerPhoto("gallery")).resolves.toBeNull();
  expect(Picker.launchImageLibraryAsync).toHaveBeenCalledWith(
    expect.objectContaining({ allowsEditing: true, mediaTypes: ["images"] }),
  );
});
test("discard only deletes temporary app-cache copies, never original gallery files", () => {
  discardCustomerPhoto("file:///storage/emulated/0/DCIM/original.jpg");
  expect(File).not.toHaveBeenCalled();
  discardCustomerPhoto("file:///app/cache/ImagePicker/demo.jpg");
  expect(remove).toHaveBeenCalledTimes(1);
});
