// One serialized, persisted snapshot. A failed save never publishes a success.
export function createRepository(storage, seed) {
  let state,
    queue = Promise.resolve();
  const subscribers = new Set();
  const publish = (next) => {
    state = next;
    subscribers.forEach((fn) => fn(state));
    return state;
  };
  return {
    load() {
      const task = queue
        .catch(() => {})
        .then(async () => {
          const raw = await storage.getItem("shopsure-native-v1");
          const next = raw ? JSON.parse(raw) : seed();
          if (
            next.nativeVersion !== 1 ||
            !Array.isArray(next.catalog) ||
            !next.baskets ||
            !next.accounts
          )
            throw Error(
              "Saved demo data is incompatible. Retry or reset in Developer tools.",
            );
          if (!raw)
            await storage.setItem("shopsure-native-v1", JSON.stringify(next));
          return publish(next);
        });
      queue = task;
      return task;
    },
    reset() {
      const task = queue
        .catch(() => {})
        .then(async () => {
          const next = seed();
          await storage.setItem("shopsure-native-v1", JSON.stringify(next));
          return publish(next);
        });
      queue = task;
      return task;
    },
    snapshot: () => state,
    subscribe(fn) {
      subscribers.add(fn);
      return () => subscribers.delete(fn);
    },
    commit(updater) {
      const task = queue
        .catch(() => {})
        .then(async () => {
          if (!state) throw Error("Demo data is still loading.");
          const next = await updater(structuredClone(state));
          await storage.setItem("shopsure-native-v1", JSON.stringify(next));
          return publish(next);
        });
      queue = task;
      return task;
    },
  };
}
