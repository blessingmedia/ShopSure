export * from "@shopsure/core/domain/commerce.js";
const tabScopedDemoKeys = new Set([
  "customer-session",
  "workspace",
  "studio-route",
]);
function demoStorage(key) {
  if (!tabScopedDemoKeys.has(key) || typeof sessionStorage === "undefined")
    return localStorage;
  const name = "shopsure-demo-v2-" + key;
  if (sessionStorage.getItem(name) === null) {
    const legacy = localStorage.getItem(name);
    sessionStorage.setItem(name, legacy === null ? "null" : legacy);
  }
  return sessionStorage;
}
export function readDemo(key, fallback) {
  try {
    const v = JSON.parse(demoStorage(key).getItem("shopsure-demo-v2-" + key));
    if (v == null) return fallback;
    if (Array.isArray(fallback) && !Array.isArray(v)) return fallback;
    if (
      fallback &&
      typeof fallback === "object" &&
      !Array.isArray(fallback) &&
      (typeof v !== "object" || Array.isArray(v))
    )
      return fallback;
    return v;
  } catch {
    return fallback;
  }
}
export function writeDemo(key, value) {
  try {
    const serialized = JSON.stringify(value);
    demoStorage(key).setItem("shopsure-demo-v2-" + key, serialized);
    if (tabScopedDemoKeys.has(key))
      localStorage.setItem("shopsure-demo-v2-" + key, serialized);
    return true;
  } catch {
    return false;
  }
}
