import React from "react";
import { LiveProtected } from "../src/live-shop";
import { LiveRetailerStudio } from "../src/live-retailer-studio";
import { StudioTheme } from "../src/ui";

export default function Page() {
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
