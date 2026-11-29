import React from "react";
import { apiOrigin } from "../src/live-api";
import { LiveProtected } from "../src/live-shop";
import { CustomerHelp } from "../src/customer-account";
export default function Page() { return apiOrigin ? <LiveProtected title="Support" reason="Sign in to manage your requests." /> : <CustomerHelp />; }
