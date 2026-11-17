import React from "react";
import { StudioCollections } from "../src/studio-store";
import { StudioTheme } from "../src/ui";
export default function CollectionsRoute() {
  return (
    <StudioTheme>
      <StudioCollections />
    </StudioTheme>
  );
}
