import React from "react";
import { apiOrigin } from "../../src/live-api";
import { LiveProfile } from "../../src/live-screens";
import { Profile } from "../../src/profile";
import { useWorkspace } from "../../src/workspace-mode";
export default function Page() {
  useWorkspace("shop");
  return apiOrigin ? <LiveProfile /> : <Profile />;
}
