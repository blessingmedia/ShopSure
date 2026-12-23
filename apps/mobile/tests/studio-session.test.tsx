import {
  beginSession,
  carryCover,
  clearSession,
  loadSession,
  saveSession,
  sessionId,
} from "../src/studio-session";

jest.mock("expo-crypto", () => {
  let sequence = 0;
  return { randomUUID: () => String(++sequence) };
});
jest.mock("expo-sqlite/kv-store", () => {
  const store = new Map<string, string>();
  return {
    getItemSync: (k: string) => store.get(k),
    setItemSync: (k: string, v: string) => store.set(k, v),
    removeItemSync: (k: string) => store.delete(k),
  };
});
jest.mock("expo-file-system", () => {
  const files = new Set<string>();
  class Directory {
    uri: string;
    constructor(root: string, folder: string) {
      this.uri = root + "/" + folder + "/";
    }
    create() {}
  }
  class File {
    uri: string;
    constructor(path: string | Directory, name: string) {
      this.uri = typeof path === "string" ? path : path.uri + name;
    }
    get extension() {
      return ".png";
    }
    get parentDirectory() {
      return new Directory("private", "studio-pending");
    }
    get name() {
      return this.uri.split("/").pop();
    }
    get exists() {
      return files.has(this.uri);
    }
    copy(other: File) {
      files.add(other.uri);
    }
    delete() {
      files.delete(this.uri);
    }
  }
  return { Directory, File, Paths: { document: "private" } };
});
it("resumes an interrupted upload in the same gallery and never replays it automatically", () => {
  const id = sessionId("qa", "owner", "a");
  const images = ["front", "side", "back"].map((uri) => ({
    uri,
    width: 20,
    height: 30,
  }));
  const state = beginSession(id, images);
  expect(loadSession(id)).toEqual(state);
  expect(loadSession(sessionId("qa", "other", "a"))).toBeUndefined();
  expect(loadSession(sessionId("qa", "owner", "b"))).toBeUndefined();
  expect(loadSession(sessionId("other", "owner", "a"))).toBeUndefined();
  const pending = {
    ...state,
    assets: state.assets.slice(1),
    arranging: false,
    pending: true,
  };
  saveSession(id, pending);
  expect(loadSession(id)).toEqual(pending);
  clearSession(id);
  expect(loadSession(id)).toBeUndefined();
  saveSession(id, pending);
  expect(() => loadSession(id)).toThrow(/unavailable/);
});

it("carries a local cover into Photos and appends new views without losing their order", () => {
  const key = sessionId("qa", "owner", "new");
  const cover = beginSession("cover", [
    { uri: "front", width: 300, height: 400 },
  ]);
  carryCover("cover", key);
  expect(loadSession("cover")).toBeUndefined();
  const start = loadSession(key)!;
  expect(start.arranging).toBe(true);
  expect(start.assets[0].uri).not.toBe(cover.assets[0].uri);
  const next = beginSession(
    key,
    ["back", "side"].map((uri) => ({ uri, width: 100, height: 200 })),
    undefined,
    start,
  );
  expect(next.assets).toHaveLength(3);
  expect(next.assets[0]).toEqual(start.assets[0]);
  expect(loadSession(key)?.all).toHaveLength(3);
  clearSession(key);
});

it("keeps the remaining gallery on cover replacement and rejects repeated assets before saving", () => {
  const image = (assetId: string) => ({
    uri: assetId,
    assetId,
    width: 240,
    height: 320,
  });
  const session = beginSession(
    "draft-views",
    ["front", "side", "back"].map(image),
  );
  expect(() =>
    beginSession("draft-views", [image("side")], undefined, session),
  ).toThrow(/different photo/);
  expect(loadSession("draft-views")).toEqual(session);
  const changed = beginSession(
    "draft-views",
    [image("model")],
    undefined,
    session,
    true,
  );
  expect(changed.assets.map((a) => a.assetId)).toEqual([
    "model",
    "side",
    "back",
  ]);
  carryCover("draft-views", "product-views");
  expect(loadSession("product-views")?.assets.map((a) => a.assetId)).toEqual([
    "model",
    "side",
    "back",
  ]);
  clearSession("product-views");
});
