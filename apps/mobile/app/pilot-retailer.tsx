import React from "react";
import { LiveProtected } from "../src/live-shop";
import { LiveRetailerApplication } from "../src/live-retailer-application";
export default function Page() { return <LiveProtected title="Retailer application" reason="Sign in to access your workspace."><LiveRetailerApplication /></LiveProtected>; }
