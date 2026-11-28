import { LiveProtected } from "../src/live-shop";
import React from "react";
import { apiOrigin } from "../src/live-api";
import { LiveOrders } from "../src/live-screens";
import { Orders } from "../src/shopping";
export default function Page() {
  return apiOrigin ? <LiveProtected title="Orders" reason="Sign in to follow your orders."><LiveOrders /></LiveProtected> : <Orders />;
}
