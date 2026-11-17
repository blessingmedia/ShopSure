import React from "react";
import { useLocalSearchParams } from "expo-router";
import { Listing } from "../src/studio";
import { StockEditor } from "../src/studio-stock";
import { StudioTheme } from "../src/ui";
export default function ListingRoute() {
  const { stock } = useLocalSearchParams<{ stock?: string }>();
  return (
    <StudioTheme>{stock === "1" ? <StockEditor /> : <Listing />}</StudioTheme>
  );
}
