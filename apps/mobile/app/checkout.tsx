import React from "react";
import { apiOrigin } from "../src/live-api";
import { LiveCheckout } from "../src/live-screens";
import { Checkout } from "../src/shopping";
export default function Page() {
  return apiOrigin ? <LiveCheckout /> : <Checkout />;
}
