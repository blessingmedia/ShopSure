import React from "react";
import { apiOrigin } from "../../src/live-api";
import { LiveOrderDetail } from "../../src/live-screens";
import { Orders } from "../../src/shopping";

export default function Page() {
  return apiOrigin ? <LiveOrderDetail /> : <Orders />;
}
