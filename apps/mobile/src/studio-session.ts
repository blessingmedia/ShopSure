import { randomUUID } from "expo-crypto";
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
  previous?: Session,
  replaceFirst = false,
) {
  const identities = [
    ...(previous?.assets.slice(replaceFirst ? 1 : 0) ?? []),
    ...assets,
  ].map((a) => a.assetId || a.uri);
  if (new Set(identities).size !== identities.length)
    throw Error("Choose a different photo for each view.");
  const dir = new Directory(Paths.document, "studio-pending");
  dir.create({ intermediates: true, idempotent: true });
  const saved: ImagePickerAsset[] = [];
  try {
    for (const asset of assets) {
      const source = new File(asset.uri);
      const target = new File(
        dir,
        "original-" + randomUUID() + source.extension,
      );
      source.copy(target);
      saved.push({
        assetId: asset.assetId,
        uri: target.uri,
        width: asset.width,
        height: asset.height,
      });
    }
    const session: Session = {
      assets:
        replaceFirst && previous
          ? [...saved, ...previous.assets.slice(1)]
          : [...(previous?.assets ?? []), ...saved],
      all: [...(previous?.all ?? []), ...saved.map((a) => a.uri)],
      key,
      arranging: !!previous || saved.length > 1,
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

// Copy before cleanup so an interrupted transfer never loses the only original.
export function carryCover(draft: string, product: string) {
  const cover = loadSession(draft);
  if (!cover) return;
  const session = beginSession(product, cover.assets);
  saveSession(product, { ...session, arranging: true });
  clearSession(draft);
}
