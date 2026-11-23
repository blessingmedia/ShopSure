import React from "react";
import { apiOrigin } from "../../src/live-api";
import { LiveBag } from "../../src/live-screens";
import { Bag } from "../../src/shopping";
export default function Page() {
  return apiOrigin ? <LiveBag /> : <Bag />;
}
