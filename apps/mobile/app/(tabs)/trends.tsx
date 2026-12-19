import React from "react";
import { apiOrigin } from "../../src/live-api";
import { LiveTrends } from "../../src/live-trends";
import { Browse } from "../../src/catalog";
export default function Page() { return apiOrigin ? <LiveTrends /> : <Browse mode="trends" />; }
