import { apiOrigin } from "../../src/live-api";
import { LiveBrowse } from "../../src/live-screens";
import React from "react";
import { Browse } from "../../src/catalog";
export default function Page() {
  return apiOrigin ? <LiveBrowse mode="home" /> : <Browse mode="home" />;
}
