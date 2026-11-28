import React from "react";
import { apiOrigin } from "../src/live-api";
import { LiveProtected } from "../src/live-shop";
import { Notifications } from "../src/profile";
export default function Page() { return apiOrigin ? <LiveProtected title="Notifications" reason="Sign in to keep up with your orders." /> : <Notifications />; }
