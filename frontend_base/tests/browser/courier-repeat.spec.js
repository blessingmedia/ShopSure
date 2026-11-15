import { test, expect } from "./fixtures/shared-demo.js";
test.setTimeout(180000);
async function studioTab(page) {
  await page
    .getByRole("navigation", { name: "Studio navigation" })
    .getByRole("button", { name: "Orders", exact: true })
    .click();
}
async function courierTab(page, name) {
  await page
    .getByRole("navigation", { name: "Courier navigation" })
    .getByRole("button", { name, exact: true })
    .click();
}
async function fromStudioToCourier(page, preserveView = false) {
  await page.getByRole("button", { name: "Retailer profile menu" }).click();
  await page
    .getByRole("button", { name: "Switch to Shopping", exact: false })
    .click();
  await page.getByRole("button", { name: "Me", exact: true }).click();
  await page
    .getByRole("button", { name: "Partner & staff demo", exact: true })
    .click();
  await page.getByRole("button", { name: /Tawanda Moyo/ }).click();
  if (!preserveView) await courierTab(page, "Tasks");
}
async function fromCourierToStudio(page) {
  await courierTab(page, "Profile");
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  const confirm = page.getByRole("button", {
    name: "Sign out and keep saved work",
  });
  if (await confirm.isVisible()) await confirm.click();
  await page.getByRole("button", { name: /Boutique Operations/ }).click();
  await studioTab(page);
}
test("retailer readiness and repeat demos create new courier tasks across consecutive persisted runs", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page.getByRole("button", { name: "Me", exact: true }).click();
  await page
    .getByRole("button", { name: "Partner & staff demo", exact: true })
    .click();
  await page.getByRole("button", { name: /Boutique Operations/ }).click();
  await studioTab(page);
  const refs = [];
  for (let run = 0; run < 2; run++) {
    if (run === 0) {
      await page
        .locator('[data-studio-order="SS-STUDIO-1030"] .studio-order-main')
        .click();
    } else {
      await page
        .getByRole("button", {
          name: "Create delivery demo order",
          exact: true,
        })
        .dblclick();
    }
    await page
      .getByRole("button", { name: "Ready for collection", exact: true })
      .dblclick();
    await expect(
      page.getByRole("button", { name: "Show pickup code", exact: true }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Show pickup code", exact: true })
      .click();
    const heading = await page
        .getByRole("heading", { name: /^Collection PB-/ })
        .innerText(),
      ref = heading.replace("Collection ", "");
    refs.push(ref);
    const code = (
      await page
        .locator("p")
        .filter({ hasText: /^Short pickup code:/ })
        .innerText()
    )
      .replace("Short pickup code:", "")
      .trim();
    await expect(
      page.getByRole("img", { name: "Pickup QR for " + ref }),
    ).toBeVisible();
    await fromStudioToCourier(page);
    await page
      .getByRole("button", { name: "View assignment", exact: true })
      .click();
    await page
      .getByRole("button", { name: "I’m at pickup · begin verification" })
      .click();
    await page
      .getByRole("button", { name: "Enter code manually", exact: true })
      .click();
    await page.getByLabel("Retailer pickup code", { exact: true }).fill(code);
    await page
      .getByRole("button", { name: "Verify pickup code", exact: true })
      .click();
    await page
      .getByRole("checkbox", { name: "I checked the retailer" })
      .check();
    await page
      .getByRole("button", { name: "Save goods check", exact: false })
      .click();
    await page
      .getByRole("button", { name: "Confirm received goods", exact: false })
      .click();
    // The click dispatches an async save. Wait for its acknowledgement before reload.
    await expect(
      page.getByText("Awaiting retailer confirmation in Retailer Studio.", {
        exact: false,
      }),
    ).toBeVisible();
    await page.reload();
    await expect(
      page.getByText("Awaiting retailer confirmation in Retailer Studio.", {
        exact: false,
      }),
    ).toBeVisible();
    await fromCourierToStudio(page);
    await page
      .getByRole("button", { name: new RegExp("Collection " + ref) })
      .click();
    await page
      .getByRole("button", { name: "Confirm handover", exact: true })
      .dblclick();
    await expect(
      page.getByRole("heading", {
        name: "Digital handover receipt",
        exact: true,
      }),
    ).toBeVisible();
    await page.getByRole("button", { name: "All orders", exact: true }).click();
  }
  expect(new Set(refs).size).toBe(2);
  await fromStudioToCourier(page);
  await page
    .getByRole("button", { name: "Start another courier demo", exact: true })
    .dblclick();
  await expect(
    page.getByRole("button", { name: "View assignment", exact: true }),
  ).toBeVisible();
  await page.reload();
  await courierTab(page, "Tasks");
  await expect(
    page.getByRole("button", { name: "1 Assigned tasks", exact: true }),
  ).toBeVisible();
  const snapshot = await page.evaluate(async () => {
    const { readStudioSnapshot } = await import("/src/studio/persistence.js");
    const s = await readStudioSnapshot();
    return {
      receipts: s.custodyReceipts.length,
      batches: s.pickupBatches.length,
      collected: s.orders.filter(
        (o) => o.smartHandoff && o.status === "Collected by ShopSure",
      ).length,
    };
  });
  expect(snapshot).toEqual({ receipts: 2, batches: 3, collected: 2 });
  expect(errors).toEqual([]);
  await page.screenshot({
    path: "docs/verification/courier-repeat-demo-390.png",
  });
});
test("previously ready Retailer fixtures can be sent to Courier and expired demo codes can be renewed", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Me", exact: true }).click();
  await page
    .getByRole("button", { name: "Partner & staff demo", exact: true })
    .click();
  await page.getByRole("button", { name: /Boutique Operations/ }).click();
  await studioTab(page);
  await page
    .locator('[data-studio-order="SS-STUDIO-1032"] .studio-order-main')
    .click();
  await page
    .getByRole("button", { name: "Send to courier demo", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Show pickup code", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Show the pickup code", exact: true }),
  ).toBeVisible();
  const oldCode = await page
    .locator("p")
    .filter({ hasText: /^Short pickup code:/ })
    .innerText();
  await fromStudioToCourier(page);
  await page
    .getByRole("button", { name: "View assignment", exact: true })
    .click();
  await page
    .getByRole("button", { name: "I’m at pickup · begin verification" })
    .click();
  await page
    .getByRole("button", { name: "Enter code manually", exact: true })
    .click();
  await page
    .getByLabel("Retailer pickup code", { exact: true })
    .fill(oldCode.replace("Short pickup code:", "").trim());
  await page
    .getByRole("button", { name: "Verify pickup code", exact: true })
    .click();
  await expect(
    page.getByRole("heading", {
      name: "Demo pickup code verified",
      exact: true,
    }),
  ).toBeVisible();
  const courierPage = await page.context().newPage();
  await courierPage.goto("/");
  await expect(
    courierPage.getByRole("heading", {
      name: "Demo pickup code verified",
      exact: true,
    }),
  ).toBeVisible();
  await fromCourierToStudio(page);
  await page.getByRole("button", { name: /Collection PB-/ }).click();
  await page.evaluate(async () => {
    const { updateStudioSnapshot } = await import("/src/studio/persistence.js");
    await updateStudioSnapshot((s) => {
      const n = structuredClone(s);
      n.pickupBatches[0].credential.expiresAt = Date.now() - 1000;
      return n;
    });
  });
  await page.reload();
  await page
    .getByRole("button", { name: "Renew demo pickup code", exact: true })
    .click();
  await expect(
    page.locator("p").filter({ hasText: /^Short pickup code:/ }),
  ).not.toHaveText(oldCode);
  await expect(page.getByRole("img", { name: /Pickup QR/ })).toBeVisible();
  // Signing out this identity in the other tab invalidates the shared demo session.
  // Reauthenticate explicitly before checking the changed credential's recovery UI.
  await courierPage
    .getByRole("button", { name: "Choose another profile", exact: true })
    .click();
  await courierPage.getByRole("button", { name: /Tawanda Moyo/ }).click();
  await expect(
    courierPage.getByRole("button", {
      name: "I’m at pickup · begin verification",
    }),
  ).toBeVisible();
  await expect(
    courierPage.getByText("The pickup code changed.", { exact: false }),
  ).toBeVisible();
  await courierTab(courierPage, "Tasks");
  await expect(
    courierPage.getByRole("button", { name: "1 Assigned tasks", exact: true }),
  ).toBeVisible();
});
