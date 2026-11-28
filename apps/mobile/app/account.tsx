import React from "react";
import { apiOrigin } from "../src/live-api";
import { LiveProtected } from "../src/live-shop";
import { CustomerAccount } from "../src/customer-account";
export default function Page() { return apiOrigin ? <LiveProtected title="Account" reason="Sign in to manage your account." /> : <CustomerAccount />; }
