import React from "react";
import { LiveProtected } from "../src/live-shop";
import { LiveRetailerApplication } from "../src/live-retailer-application";
import { useWorkspace } from "../src/workspace-mode";
export default function Page() {
  useWorkspace("retailer");
  return <LiveProtected title="Retailer application" reason="Sign in to access your workspace."><LiveRetailerApplication /></LiveProtected>;
}
