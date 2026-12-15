import React from "react";
import { LiveProtected } from "../src/live-shop";
import { LiveStudioOrders } from "../src/live-studio-orders";
import { StudioTheme } from "../src/ui";

export default function Page() {
  return (
    <StudioTheme>
      <LiveProtected
        title="Studio orders"
        reason="Sign in to view your store’s orders."
      >
        <LiveStudioOrders />
      </LiveProtected>
    </StudioTheme>
  );
}
