import { getDocumentAsync } from "expo-document-picker";
import { File } from "expo-file-system";
import { discardCustomerPhoto } from "./customer-photo";

const formats = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
const maxBytes = 5 * 1024 * 1024;

export async function chooseBusinessDocument() {
  const choice = await getDocumentAsync({
    type: formats,
    copyToCacheDirectory: true,
    base64: false,
  });
  if (choice.canceled) return null;

  const asset = choice.assets[0];
  try {
    const file = asset.file ?? new File(asset.uri);
    const mime = asset.mimeType || file.type;
    if (!formats.includes(mime))
      throw Error("Choose a PDF, JPEG, PNG or WebP file.");
    if (file.size > maxBytes) throw Error("Choose a file of 5 MB or less.");
    return { mime, bytes: await file.arrayBuffer() };
  } finally {
    try {
      discardCustomerPhoto(asset.uri);
    } catch {
      /* The device also clears cached picker files. */
    }
  }
}
