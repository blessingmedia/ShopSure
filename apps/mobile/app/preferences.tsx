import React from "react";
import { apiOrigin } from "../src/live-api";
import { LiveDeliveryPreferences } from "../src/live-delivery";
import { Preferences } from "../src/profile";
export default function Page() { return apiOrigin ? <LiveDeliveryPreferences /> : <Preferences />; }
