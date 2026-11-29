import { LiveProtected } from "../src/live-shop";
import React from "react";
import { apiOrigin } from "../src/live-api";
import { LiveCheckout } from "../src/live-screens";
import { Checkout } from "../src/shopping";
export default function Page() {
  return apiOrigin ? <LiveProtected title="Checkout" reason="Sign in to complete checkout."><LiveCheckout /></LiveProtected> : <Checkout />;
}
