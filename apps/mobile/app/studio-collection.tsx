import React from "react";
import { StudioCollectionEditor } from "../src/studio-store";
import { StudioTheme } from "../src/ui";
export default function CollectionRoute() {
  return (
    <StudioTheme>
      <StudioCollectionEditor />
    </StudioTheme>
  );
}
