import { test as base } from "@playwright/test";
import { randomUUID } from "node:crypto";
export { expect, chromium } from "@playwright/test";

export const test = base.extend({
  demoWorkspace: async ({}, use) => {
    await use("test-" + randomUUID());
  },
  context: async ({ context, demoWorkspace }, use) => {
    await context.addInitScript((workspace) => {
      // Opaque QR/image frames have no storage origin; seed only app documents.
      if (["http:", "https:"].includes(location.protocol))
        localStorage.setItem("shopsure-shared-workspace", workspace);
    }, demoWorkspace);
    await use(context);
  },
});
