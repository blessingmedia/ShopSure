import { apiOrigin } from "../../src/live-api";
import { LiveUnavailable } from "../../src/live-screens";
import React from "react";
import { Browse } from "../../src/catalog";
export default function Page() {
  return apiOrigin ? (
    <LiveUnavailable title="Categories" />
  ) : (
    <Browse mode="categories" />
  );
}
