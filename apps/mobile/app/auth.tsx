import React from "react";
import { apiOrigin } from "../src/live-api";
import { LiveProtected } from "../src/live-shop";
import { Auth } from "../src/auth";
export default function Page() { return apiOrigin ? <LiveProtected title="Sign in" reason="Sign in to save your style and follow your orders." /> : <Auth />; }
