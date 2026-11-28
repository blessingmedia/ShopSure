const key = "shopsure-delivery-town";
export async function readDeliveryTown() { return globalThis.localStorage.getItem(key); }
export async function writeDeliveryTown(town: string) { globalThis.localStorage.setItem(key, town); }
