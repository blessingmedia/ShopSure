import React from "react";
import { apiOrigin } from "../../src/live-api";
import { LiveProfile } from "../../src/live-screens";
import { Profile } from "../../src/profile";
export default function Page() {
  return apiOrigin ? <LiveProfile /> : <Profile />;
}
