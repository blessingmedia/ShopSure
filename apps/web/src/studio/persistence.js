let database;
function openDatabase() {
  if (!database)
    database = new Promise((resolve, reject) => {
      const request = indexedDB.open("shopsure-studio-v1", 1);
      request.onupgradeneeded = () =>
        request.result.createObjectStore("snapshots");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () =>
        reject(
          Error("Browser storage is unavailable. Your changes were not saved."),
        );
      request.onblocked = () =>
        reject(Error("Close other ShopSure tabs and try saving again."));
    }).catch((error) => {
      database = null;
      throw error;
    });
  return database;
}
async function readLocalSnapshot() {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const request = db
      .transaction("snapshots")
      .objectStore("snapshots")
      .get("studio");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function writeLocalSnapshot(value) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction("snapshots", "readwrite");
    transaction.objectStore("snapshots").put(value, "studio");
    transaction.oncomplete = resolve;
    transaction.onerror = () =>
      reject(
        Error(
          "Browser storage is full or unavailable. Your changes were not saved.",
        ),
      );
    transaction.onabort = () =>
      reject(Error("The save was interrupted. Please try again."));
  });
}
export async function readImageFiles(files) {
  if (files.length > 6) throw Error("Choose up to six images.");
  return Promise.all(
    [...files].map(
      (file) =>
        new Promise((resolve, reject) => {
          if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
            reject(Error("Choose JPEG, PNG or WebP images."));
            return;
          }
          if (!file.size || file.size > 4 * 1024 * 1024) {
            reject(Error("Each image must be between 1 byte and 4 MB."));
            return;
          }
          const reader = new FileReader();
          reader.onerror = () =>
            reject(Error("This image could not be read. Try another file."));
          reader.onload = () => {
            const image = new Image();
            image.onload = () =>
              image.naturalWidth * image.naturalHeight > 40000000
                ? reject(Error("Choose an image below 40 megapixels."))
                : resolve(reader.result);
            image.onerror = () =>
              reject(Error("The selected file is not a readable image."));
            image.src = reader.result;
          };
          reader.readAsDataURL(file);
        }),
    ),
  );
}
async function updateLocalSnapshot(updater, fallback) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction("snapshots", "readwrite");
    const store = transaction.objectStore("snapshots");
    const request = store.get("studio");
    let next, error;
    request.onsuccess = () => {
      try {
        next = updater(request.result || fallback);
        if (next !== request.result) store.put(next, "studio");
      } catch (e) {
        error = e;
        transaction.abort();
      }
    };
    transaction.oncomplete = () => resolve(next);
    transaction.onerror = () =>
      reject(
        error || Error("The change could not be saved. Please try again."),
      );
    transaction.onabort = () =>
      reject(error || Error("The save was interrupted. Please try again."));
  });
}

let sharedAvailable;
let cachedRevision = -1;
function sharedHeaders() {
  return {
    "Content-Type": "application/json",
    "X-ShopSure-Demo-Workspace":
      localStorage.getItem("shopsure-shared-workspace") || "shared",
  };
}
async function sharedRequest(body) {
  const response = await fetch("/_shopsure/demo-state", {
    method: body ? "PUT" : "GET",
    headers: sharedHeaders(),
    cache: "no-store",
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (
    !body &&
    (response.status === 404 ||
      !response.headers.get("content-type")?.includes("application/json"))
  ) {
    if (import.meta.env.DEV)
      throw Error("Shared demo server is unavailable. Restart the dev server.");
    sharedAvailable = false;
    return null;
  }
  const data = await response.json();
  if (!response.ok && response.status !== 409)
    throw Error(data.error || "Shared demo update failed. Try again.");
  sharedAvailable = true;
  return { ...data, conflict: response.status === 409 };
}
async function cacheShared(data) {
  if (!data.snapshot || cachedRevision === data.revision) return;
  const db = await openDatabase();
  // Preserve the original browser-only dataset before adopting the shared server's records.
  await new Promise((resolve, reject) => {
    const tx = db.transaction("snapshots", "readwrite");
    const store = tx.objectStore("snapshots");
    const backup = store.get("pre-shared-backup");
    backup.onsuccess = () => {
      if (backup.result !== undefined) return;
      const prior = store.get("studio");
      prior.onsuccess = () => {
        if (prior.result) store.put(prior.result, "pre-shared-backup");
      };
    };
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
  await writeLocalSnapshot(data.snapshot);
  cachedRevision = data.revision;
}
export async function readStudioSnapshot() {
  if (sharedAvailable === false || !navigator.onLine)
    return readLocalSnapshot();
  const data = await sharedRequest();
  if (!data) return readLocalSnapshot();
  if (!data.snapshot) return readLocalSnapshot();
  await cacheShared(data);
  return data.snapshot;
}
export async function updateStudioSnapshot(updater, fallback) {
  if (sharedAvailable === false) return updateLocalSnapshot(updater, fallback);
  if (!navigator.onLine)
    throw Error("Reconnect to save shared handoff changes.");
  let data = await sharedRequest();
  if (!data) return updateLocalSnapshot(updater, fallback);
  for (let attempt = 0; attempt < 8; attempt++) {
    const before = data.snapshot || fallback;
    const snapshot = updater(before);
    if (snapshot === before && data.snapshot) {
      await cacheShared(data);
      return snapshot;
    }
    data = await sharedRequest({ expectedRevision: data.revision, snapshot });
    if (!data.conflict) {
      await cacheShared(data);
      return data.snapshot;
    }
  }
  throw Error(
    "Another user is updating this collection. Try the action again.",
  );
}
export async function writeStudioSnapshot(snapshot) {
  return updateStudioSnapshot(() => snapshot, snapshot);
}
