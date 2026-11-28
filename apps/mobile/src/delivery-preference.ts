import Storage from "expo-sqlite/kv-store";
const key = "shopsure-delivery-town";
export const readDeliveryTown = () => Storage.getItem(key);
export const writeDeliveryTown = (town: string) => Storage.setItem(key, town);
