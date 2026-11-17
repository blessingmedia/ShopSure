import React from "react";
import { StoreSettings } from "../src/studio-store";
import { StudioTheme } from "../src/ui";
export default function SettingsRoute() {
  return (
    <StudioTheme>
      <StoreSettings />
    </StudioTheme>
  );
}
