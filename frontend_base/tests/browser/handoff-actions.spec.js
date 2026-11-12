import { test, expect } from "./fixtures/shared-demo.js";
test.setTimeout(120000);
async function signIn(page, name) {
  await page.goto("/");
  await expect
    .poll(
      async () =>
        (await page
          .getByRole("navigation", { name: "Courier navigation" })
          .count()) +
        (await page.getByRole("button", { name: "Me", exact: true }).count()),
    )
    .toBeGreaterThan(0);
  if (
    await page.getByRole("navigation", { name: "Courier navigation" }).count()
  ) {
    await page
      .getByRole("navigation", { name: "Courier navigation" })
      .getByRole("button", { name: "Profile", exact: true })
      .click();
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
  } else {
    await page.getByRole("button", { name: "Me", exact: true }).click();
    await page
      .getByRole("button", { name: "Partner & staff demo", exact: true })
      .click();
  }
  await page.getByRole("button", { name: new RegExp(name) }).click();
}
for (const broadcast of [true, false])
  test(`parallel SmartHandoff keeps roles through refresh and updates both tabs (${broadcast ? "broadcast" : "focus fallback"})`, async ({
    page,
    context,
  }) => {
    if (!broadcast)
      await context.addInitScript(() => {
        window.BroadcastChannel = undefined;
      });
    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page, "Tawanda Moyo");
    await page
      .getByRole("button", { name: "Load shared courier demo" })
      .click();
    const retailer = await context.newPage();
    await retailer.setViewportSize({ width: 390, height: 844 });
    await signIn(retailer, "Boutique Operations");
    await retailer
      .getByRole("navigation", { name: "Studio navigation" })
      .getByRole("button", { name: "Orders", exact: true })
      .click();
    await retailer.getByRole("button", { name: /Collection PB-0001/ }).click();
    await expect(
      retailer.getByRole("img", { name: /Pickup QR/ }),
    ).toBeVisible();
    await page.reload();
    await expect(
      page.getByRole("navigation", { name: "Courier navigation" }),
    ).toBeVisible();
    await retailer.reload();
    await expect(
      retailer.getByRole("navigation", { name: "Studio navigation" }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "View assignment", exact: true })
      .click();
    await page.getByRole("button", { name: /begin verification/ }).click();
    await page
      .getByRole("button", { name: "Enter code manually", exact: true })
      .click();
    const code = (
      await retailer
        .locator("p")
        .filter({ hasText: /^Short pickup code:/ })
        .innerText()
    )
      .replace("Short pickup code:", "")
      .trim();
    await page.getByLabel("Retailer pickup code", { exact: true }).fill(code);
    await page
      .getByRole("button", { name: "Verify pickup code", exact: true })
      .click();
    await page
      .getByRole("checkbox", { name: "I checked the retailer" })
      .check();
    await page.getByRole("button", { name: /Save goods check/ }).click();
    await page.getByRole("button", { name: /Confirm received goods/ }).click();
    await expect(
      page.getByText("Awaiting retailer confirmation in Retailer Studio.", {
        exact: false,
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", {
        name: /Open retailer|Continue as retailer|Switch to retailer/,
      }),
    ).toHaveCount(0);
    if (!broadcast)
      await retailer.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(
      retailer.getByRole("button", { name: "Confirm handover", exact: true }),
    ).toBeInViewport();
    await expect(retailer.getByRole("img", { name: /Pickup QR/ })).toHaveCount(
      0,
    );
    await expect(
      retailer.getByRole("button", {
        name: /Continue as courier|Switch to courier/,
      }),
    ).toHaveCount(0);
    if (broadcast) {
      await retailer.screenshot({
        path: "docs/verification/parallel-retailer-confirm.png",
      });
      await page.screenshot({
        path: "docs/verification/parallel-courier-waiting.png",
      });
    }
    await retailer
      .getByRole("button", { name: "Confirm handover", exact: true })
      .click();
    await expect(
      retailer.getByRole("heading", {
        name: "Digital handover receipt",
        exact: true,
      }),
    ).toBeVisible();
    if (!broadcast)
      await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(
      page.getByRole("heading", { name: "Handover completed", exact: true }),
    ).toBeVisible();
    await page
      .getByRole("navigation", { name: "Courier navigation" })
      .getByRole("button", { name: "Tasks", exact: true })
      .click();
    await page.getByRole("button", { name: /SS-1028 Harare Dispatch/ }).click();
    await expect(
      page.getByRole("button", {
        name: "Continue to hub drop-off",
        exact: true,
      }),
    ).toBeVisible();
    await page.reload();
    await retailer.reload();
    await expect(
      page.getByRole("navigation", { name: "Courier navigation" }),
    ).toBeVisible();
    await expect(
      retailer.getByRole("navigation", { name: "Studio navigation" }),
    ).toBeVisible();
    await expect(
      retailer.getByRole("heading", {
        name: "Digital handover receipt",
        exact: true,
      }),
    ).toBeVisible();
    if (broadcast) {
      await retailer.screenshot({
        path: "docs/verification/parallel-retailer-complete.png",
      });
      await page.screenshot({
        path: "docs/verification/parallel-courier-complete.png",
      });
    }
  });

test("pending handoff can be withdrawn and retried with the retailer short code in parallel tabs", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, "Tawanda Moyo");
  await page.getByRole("button", { name: "Load shared courier demo" }).click();
  const retailer = await context.newPage();
  await retailer.setViewportSize({ width: 390, height: 844 });
  await signIn(retailer, "Boutique Operations");
  await retailer
    .getByRole("navigation", { name: "Studio navigation" })
    .getByRole("button", { name: "Orders", exact: true })
    .click();
  await retailer.getByRole("button", { name: /Collection PB-0001/ }).click();
  const oldCode = (
    await retailer
      .locator("p")
      .filter({ hasText: /^Short pickup code:/ })
      .innerText()
  )
    .replace("Short pickup code:", "")
    .trim();
  await page
    .getByRole("button", { name: "View assignment", exact: true })
    .click();
  await page.getByRole("button", { name: /begin verification/ }).click();
  await page.getByText("Demo scan tools", { exact: true }).click();
  await page
    .getByRole("button", { name: "Use generated demo code", exact: true })
    .click();
  await page.getByRole("checkbox", { name: "I checked the retailer" }).check();
  await page.getByRole("button", { name: /Save goods check/ }).click();
  await page.getByRole("button", { name: /Confirm received goods/ }).click();
  await expect(
    retailer.getByRole("button", { name: "Confirm handover", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Cancel handoff", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Cancel and retry", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Scan pickup code", exact: true }),
  ).toBeVisible();
  await expect(
    retailer.getByRole("img", { name: "Pickup QR for PB-0001", exact: true }),
  ).toBeVisible();
  await expect(
    retailer.getByRole("button", { name: "Confirm handover", exact: true }),
  ).toHaveCount(0);
  const freshCode = (
    await retailer
      .locator("p")
      .filter({ hasText: /^Short pickup code:/ })
      .innerText()
  )
    .replace("Short pickup code:", "")
    .trim();
  expect(freshCode).not.toBe(oldCode);
  await page
    .getByRole("button", { name: "Enter code manually", exact: true })
    .click();
  await page.getByLabel("Retailer pickup code", { exact: true }).fill(oldCode);
  await page
    .getByRole("button", { name: "Verify pickup code", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText("Invalid pickup code");
  await page
    .getByLabel("Retailer pickup code", { exact: true })
    .fill(freshCode);
  await page
    .getByRole("button", { name: "Verify pickup code", exact: true })
    .click();
  await page.getByRole("checkbox", { name: "I checked the retailer" }).check();
  await page.getByRole("button", { name: /Save goods check/ }).click();
  await page.getByRole("button", { name: /Confirm received goods/ }).click();
  await page.screenshot({
    path: "docs/verification/courier-retried-handoff.png",
  });
  await retailer
    .getByRole("button", { name: "Confirm handover", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Handover completed", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Cancel handoff", exact: true }),
  ).toHaveCount(0);
  const state = await page.evaluate(async () => {
    const { readStudioSnapshot } = await import("/src/studio/persistence.js");
    const s = await readStudioSnapshot();
    return {
      batches: s.pickupBatches.length,
      receipts: s.custodyReceipts.length,
      withdrawals: s.handoffAudit.filter(
        (e) => e.type === "COURIER_CONFIRMATION_WITHDRAWN",
      ).length,
    };
  });
  expect(state).toEqual({ batches: 1, receipts: 1, withdrawals: 1 });
});

test("an off-duty courier can go on duty and begin from the assignment", async ({
  page,
}) => {
  await signIn(page, "Tawanda Moyo");
  await page.getByRole("button", { name: "Load shared courier demo" }).click();
  await page
    .getByRole("navigation", { name: "Courier navigation" })
    .getByRole("button", { name: "Profile", exact: true })
    .click();
  await page.getByRole("button", { name: "On duty", exact: true }).click();
  await page
    .getByRole("navigation", { name: "Courier navigation" })
    .getByRole("button", { name: "Tasks", exact: true })
    .click();
  await page
    .getByRole("button", { name: "View assignment", exact: true })
    .click();
  const resume = page.getByRole("button", {
    name: "Go on duty and verify pickup",
    exact: true,
  });
  await expect(resume).toBeEnabled();
  await expect(resume).toBeInViewport();
  await page.screenshot({
    path: "docs/verification/courier-off-duty-recovery.png",
  });
  await resume.click();
  await expect(
    page.getByRole("heading", { name: "Scan pickup code", exact: true }),
  ).toBeVisible();
  const state = await page.evaluate(async () => {
    const { readStudioSnapshot } = await import("/src/studio/persistence.js");
    const s = await readStudioSnapshot();
    return {
      duty: s.courierAvailability["deliverer-demo"],
      stage: s.pickupBatches[0].courierStage,
      receipts: s.custodyReceipts.length,
    };
  });
  expect(state).toEqual({ duty: true, stage: "AT_PICKUP", receipts: 0 });
});
