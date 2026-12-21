import { useCallback, useEffect, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import { Platform } from "react-native";
import * as Picker from "expo-image-picker";
import { File, Paths } from "expo-file-system";

export type PhotoSource = "camera" | "gallery";
// Local service boundary. It never uploads a photo or stores one in account state.
export async function selectCustomerPhoto(
  source: PhotoSource,
): Promise<string | null> {
  if (source === "camera") {
    const permission = await Picker.requestCameraPermissionsAsync();
    if (!permission.granted)
      throw Error(
        "Allow camera access in your device settings, or choose a photo from your gallery.",
      );
  } else if (Platform.OS === "ios") {
    const permission = await Picker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted)
      throw Error("Allow photo access in settings, or use the camera.");
  }
  // Android's system picker grants access only to the chosen photo.
  const options: Picker.ImagePickerOptions = {
    mediaTypes: ["images"],
    allowsEditing: true,
    aspect: [3, 4],
    quality: 0.85,
    exif: false,
  };
  const result =
    source === "camera"
      ? await Picker.launchCameraAsync(options)
      : await Picker.launchImageLibraryAsync(options);
  return result.canceled ? null : result.assets[0].uri;
}
export function discardCustomerPhoto(uri: string | null) {
  if (!uri) return;
  // Delete only picker/manipulator copies inside this experience's cache.
  // Never delete a gallery original or a retailer's persisted document photo.
  const cache = new URL(Paths.cache.uri).href;
  const resolved = new URL(uri);
  if (resolved.protocol === "file:" && resolved.href.startsWith(cache)) {
    const file = new File(resolved.href);
    if (file.exists) file.delete();
  }
}

export async function chooseImageUpload(source: PhotoSource = "gallery", crop?: [number, number]) {
  if (source === "camera") {
    const permission = await Picker.requestCameraPermissionsAsync();
    if (!permission.granted) throw new Error("Allow camera access to take your verification selfie.");
  }
  const choice = source === "camera"
    ? await Picker.launchCameraAsync({
        mediaTypes: ["images"],
        cameraType: Picker.CameraType.front,
        quality: 0.7,
        exif: false,
      })
    : await Picker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsMultipleSelection: false,
        ...(crop && { allowsEditing: true, aspect: crop, exif: false }),
      });
  if (choice.canceled) return null;
  const asset = choice.assets[0];
  try {
    const file = new File(asset.uri);
    const mime = asset.mimeType || file.type;
    if (!["image/jpeg", "image/png", "image/webp"].includes(mime))
      throw new Error("Choose a JPEG, PNG or WebP image.");
    if (file.size > 5 * 1024 * 1024)
      throw new Error("Choose an image under 5 MB.");
    return { mime, bytes: await file.arrayBuffer() };
  } finally {
    try {
      discardCustomerPhoto(asset.uri);
    } catch {
      /* The picker owns its cache. */
    }
  }
}
export function useCustomerPhoto() {
  const [photo, setPhoto] = useState(""),
    [error, setError] = useState(""),
    [picking, setPicking] = useState(false);
  const current = useRef<string | null>(null),
    active = useRef(true),
    focused = useRef(true),
    lock = useRef(false);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      try {
        discardCustomerPhoto(current.current);
      } catch {
        /* The OS also owns temporary cache eviction. No photo enters persisted state. */
      }
    };
  }, []);
  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      return () => {
        focused.current = false;
        try {
          discardCustomerPhoto(current.current);
          current.current = null;
          if (active.current) setPhoto("");
        } catch {
          if (active.current)
            setError("Could not remove the temporary photo. Please retry.");
        }
      };
    }, []),
  );
  const choose = async (source: PhotoSource) => {
    if (lock.current) return;
    lock.current = true;
    setPicking(true);
    setError("");
    let selected: string | null = null;
    try {
      selected = await selectCustomerPhoto(source);
      if (!selected) return;
      if (!active.current || !focused.current) {
        discardCustomerPhoto(selected);
        return;
      }
      discardCustomerPhoto(current.current);
      current.current = selected;
      setPhoto(selected);
      selected = null;
    } catch (e) {
      if (selected) {
        try {
          discardCustomerPhoto(selected);
        } catch {
          /* Temporary OS cache only. */
        }
      }
      if (active.current) setError((e as Error).message);
    } finally {
      lock.current = false;
      if (active.current) setPicking(false);
    }
  };
  const clear = () => {
    try {
      discardCustomerPhoto(current.current);
      current.current = null;
      setPhoto("");
      setError("");
    } catch {
      setError("Could not remove the temporary photo. Please retry.");
    }
  };
  return { photo, error, picking, choose, clear };
}
