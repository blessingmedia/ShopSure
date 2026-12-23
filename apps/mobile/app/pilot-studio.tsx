import React from "react";
import { LiveProtected } from "../src/live-shop";
import { LiveRetailerStudio } from "../src/live-retailer-studio";
import { StudioTheme } from "../src/ui";

import { useWorkspace } from "../src/workspace-mode";
export default function Page() {
  useWorkspace("retailer");
  return (
    <StudioTheme>
      <LiveProtected
        title="Retailer Studio"
        reason="Sign in to access your workspace."
      >
        <LiveRetailerStudio initialTab="Overview" />
      </LiveProtected>
    </StudioTheme>
  );
}
