import * as Picker from "expo-image-picker";
// Listing gallery capacity is distinct from the minimum required to publish.
export const galleryCapacity = 6;
export async function pickStudioPhotos(limit: number) {
  if (limit < 1) return [];
  const picked = await Picker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsMultipleSelection: limit > 1,
    selectionLimit: limit,
    orderedSelection: true,
    exif: false,
    quality: 1,
  });
  if (picked.canceled) return [];
  if (picked.assets.length > limit)
    throw Error("Select up to " + limit + " photos.");
  return picked.assets;
}
