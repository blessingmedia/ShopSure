import React from "react";
import { apiOrigin } from "../src/live-api";
import { LiveUnavailable } from "../src/live-screens";
import { Checkout } from "../src/shopping";
export default function Page() {
  return apiOrigin ? <LiveUnavailable title="Checkout" /> : <Checkout />;
}
