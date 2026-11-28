import React from "react";
import { apiOrigin } from "../../src/live-api";
import { LiveBrowse } from "../../src/live-screens";
import { Browse } from "../../src/catalog";
export default function Page() { return apiOrigin ? <LiveBrowse mode="categories" /> : <Browse mode="categories" />; }
