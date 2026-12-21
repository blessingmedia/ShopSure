import React from "react";
import { apiOrigin } from "../src/live-api";
import { LiveStorefront } from "../src/live-storefront";
import { Browse } from "../src/catalog";
export default function Storefront() {
  return apiOrigin ? <LiveStorefront /> : <Browse mode="store" />;
}
