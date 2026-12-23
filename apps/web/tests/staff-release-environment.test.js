import assert from "node:assert/strict";
import { test } from "node:test";
import { validateStaffReleaseEnvironment } from "../dev/staffReleaseEnvironment.js";

const release = {
  VITE_SHOPSURE_WORKSPACE: "operator",
  VITE_API_BASE_URL: "https://api.shopsure.co.zw",
  VITE_STAFF_OPERATOR_ORIGIN: "https://ops-admin.shopsure.co.zw",
  VITE_STAFF_CONTROL_ORIGIN: "https://control.shopsure.co.zw",
  VITE_TURNSTILE_SITE_KEY: "simulated-public-release-key",
};

test("both staff workspaces accept the intended release configuration", () => {
  validateStaffReleaseEnvironment(release);
  validateStaffReleaseEnvironment({ ...release, VITE_SHOPSURE_WORKSPACE: "control" });
});

test("staff release rejects missing, insecure or non-production origins", () => {
  for (const [name, value] of [
    ["VITE_SHOPSURE_WORKSPACE", ""],
    ["VITE_API_BASE_URL", "http://api.shopsure.co.zw"],
    ["VITE_API_BASE_URL", "https://shopsure-shopsure-qa-api.54llhf.easypanel.host"],
    ["VITE_STAFF_OPERATOR_ORIGIN", "https://shopsure-staff-qa-operations.pages.dev"],
    ["VITE_STAFF_OPERATOR_ORIGIN", "https://operations.shopsure.co.zw"],
    ["VITE_STAFF_CONTROL_ORIGIN", ""],
  ]) {
    assert.throws(
      () => validateStaffReleaseEnvironment({ ...release, [name]: value }),
      new RegExp(name),
    );
  }
});

test("staff release rejects a missing site key and Cloudflare test keys", () => {
  for (const key of ["", "1x00000000000000000000AA", "2x00000000000000000000AB", "3x00000000000000000000FF"]) {
    assert.throws(
      () => validateStaffReleaseEnvironment({ ...release, VITE_TURNSTILE_SITE_KEY: key }),
      /VITE_TURNSTILE_SITE_KEY/,
    );
  }
});
