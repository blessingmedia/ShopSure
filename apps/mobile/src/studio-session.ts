import { Directory, File, Paths } from "expo-file-system";
import Storage from "expo-sqlite/kv-store";
import type { ImagePickerAsset } from "expo-image-picker";

export type Session = {
  assets: ImagePickerAsset[];
  all: string[];
  key?: string;
  arranging: boolean;
  pending?: boolean;
};
export function sessionId(origin: string, account: string, product: string) {
  return "studio.gallery." + JSON.stringify([origin, account, product]);
}
export function saveSession(scope: string, state: Session) {
  Storage.setItemSync(scope, JSON.stringify(state));
}
export function loadSession(scope: string): Session | undefined {
  const raw = Storage.getItemSync(scope);
  if (!raw) return;
  const data = JSON.parse(raw) as Session;
  if (
    !data.assets.length ||
    data.assets.some((asset) => !new File(asset.uri).exists)
  )
    throw Error("The saved originals are unavailable. Choose them again.");
  return data;
}
export function clearSession(scope: string) {
  if (!scope) return;
  const raw = Storage.getItemSync(scope);
  Storage.removeItemSync(scope);
  if (!raw) return;
  try {
    const state = JSON.parse(raw) as Session;
    const dir = new Directory(Paths.document, "studio-pending");
    for (const uri of state.all) {
      Storage.removeItemSync(scope + "." + uri);
      const file = new File(uri);
      if (
        file.parentDirectory.uri === dir.uri &&
        file.name.startsWith("original-") &&
        file.exists
      )
        file.delete();
    }
  } catch {}
}
export function beginSession(
  scope: string,
  assets: ImagePickerAsset[],
  key?: string,
) {
  const dir = new Directory(Paths.document, "studio-pending");
  dir.create({ intermediates: true, idempotent: true });
  const saved: ImagePickerAsset[] = [];
  try {
    for (const asset of assets) {
      const source = new File(asset.uri);
      const target = new File(
        dir,
        "original-" +
          Date.now() +
          "-" +
          saved.length +
          "-" +
          Math.random().toString(36).slice(2) +
          source.extension,
      );
      source.copy(target);
      saved.push({ uri: target.uri, width: asset.width, height: asset.height });
    }
    const session: Session = {
      assets: saved,
      all: saved.map((a) => a.uri),
      key,
      arranging: saved.length > 1,
    };
    saveSession(scope, session);
    return session;
  } catch {
    for (const a of saved)
      try {
        new File(a.uri).delete();
      } catch {}
    throw Error(
      "Could not save photos to this device. Check storage and try again.",
    );
  }
}
