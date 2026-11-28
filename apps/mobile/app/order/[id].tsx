import { LiveProtected } from "../../src/live-shop";
import React from "react";
import { apiOrigin } from "../../src/live-api";
import { LiveOrderDetail } from "../../src/live-screens";
import { Orders } from "../../src/shopping";

export default function Page() {
  return apiOrigin ? <LiveProtected title="Order details" reason="Sign in to view your order."><LiveOrderDetail /></LiveProtected> : <Orders />;
}
