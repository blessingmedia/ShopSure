import { test, expect } from "./fixtures/shared-demo.js";
import QRCode from "qrcode";
import AxeBuilder from "@axe-core/playwright";
test.setTimeout(180000);
async function login(page, name = "Tawanda Moyo") {
  await page.goto("/");
  await page.getByRole("button", { name: "Me", exact: true }).click();
  await page
    .getByRole("button", { name: "Partner & staff demo", exact: true })
    .click();
  await page.getByRole("button", { name: new RegExp(name) }).click();
}
async function tab(page, name) {
  await page
    .getByRole("navigation", { name: "Courier navigation" })
    .getByRole("button", { name, exact: true })
    .click();
  await page.waitForTimeout(250); // Capture the settled active-tab indicator.
}
async function logout(page) {
  await tab(page, "Profile");
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  const confirm = page.getByRole("button", {
    name: "Sign out and keep saved work",
  });
  if (await confirm.isVisible()) await confirm.click();
}
async function verify(page, partial = false) {
  await page
    .getByRole("button", { name: "View assignment", exact: true })
    .click();
  await page
    .getByRole("button", { name: "I’m at pickup · begin verification" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Scan pickup code", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Enter code manually", exact: true })
    .click();
  await page.getByLabel("Retailer pickup code", { exact: true }).fill("WRONG");
  await page
    .getByRole("button", { name: "Verify pickup code", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText("Invalid pickup code");
  const payload = await page.evaluate(async () => {
    const { readStudioSnapshot } = await import("/src/studio/persistence.js");
    const s = await readStudioSnapshot();
    const b = s.pickupBatches.find(
      (b) =>
        b.assignedCourierId === "deliverer-demo" ||
        b.assignedCourierId === "contract-courier-demo",
    );
    return JSON.stringify({
      type: "SHOPSURE_PICKUP_DEMO",
      version: 1,
      batchId: b.batchId,
      credentialId: b.credential.credentialId,
      value: b.credential.value,
    });
  });
  await page.getByText("Demo scan tools", { exact: true }).click();
  const png = await QRCode.toBuffer(payload, { width: 600, margin: 4 });
  await page.getByLabel("Decode a QR image").setInputFiles({
    name: "actual-demo-qr.png",
    mimeType: "image/png",
    buffer: png,
  });
  await expect(
    page.getByRole("heading", {
      name: "Demo pickup code verified",
      exact: true,
    }),
  ).toBeVisible();
  if (partial) {
    await page.getByLabel("Accepted quantity (expected 2)").fill("1");
    await page.getByLabel("What is different?").selectOption("Missing units");
  }
  await page.getByRole("checkbox", { name: "I checked the retailer" }).check();
  await page
    .getByRole("button", { name: "Save goods check", exact: false })
    .click();
  await page
    .getByRole("button", { name: "Confirm received goods", exact: false })
    .click();
  await expect(
    page.getByText("Awaiting retailer confirmation in Retailer Studio.", {
      exact: false,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Confirm received goods", exact: false }),
  ).toHaveCount(0);
}
for (const [width, height] of [
  [360, 800],
  [375, 667],
  [390, 844],
  [412, 915],
])
  test(`courier mobile tabs, scan, inspection, refresh and accessibility ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await login(page);
    await page
      .getByRole("button", { name: "Load shared courier demo" })
      .click();
    await expect(
      page.getByRole("button", { name: "View assignment", exact: true }),
    ).toBeVisible();
    await page.locator(".c-scroll").evaluate((el) => (el.scrollTop = 0));
    await page.screenshot({
      path: `docs/verification/courier-tasks-${width}.png`,
    });
    for (const name of ["Route", "History", "Profile"]) {
      await tab(page, name);
      await page.screenshot({
        path: `docs/verification/courier-${name.toLowerCase()}-${width}.png`,
      });
      expect(
        await page
          .locator(".c-scroll")
          .evaluate((el) => el.scrollWidth <= el.clientWidth),
      ).toBe(true);
    }
    await tab(page, "Tasks");
    await verify(page, width === 360);
    await page.screenshot({
      path: `docs/verification/courier-confirm-${width}.png`,
    });
    await page.reload();
    await expect(
      page.getByText("Awaiting retailer confirmation in Retailer Studio.", {
        exact: false,
      }),
    ).toBeVisible();
    const result = await new AxeBuilder({ page })
      .include(".courier-workspace")
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(
      result.violations.map((v) => ({
        id: v.id,
        nodes: v.nodes.map((n) => n.target),
      })),
    ).toEqual([]);
    expect(errors).toEqual([]);
  });
test("shared retailer acknowledgment, hub receiver, history and offline recovery", async ({
  page,
  context,
}) => {
  await login(page);
  await page.getByRole("button", { name: "Load shared courier demo" }).click();
  await page
    .getByRole("button", { name: "View assignment", exact: true })
    .click();
  await page.screenshot({
    path: "docs/verification/courier-assignment-390.png",
  });
  await page
    .getByRole("button", { name: "I’m at pickup · begin verification" })
    .click();
  await page.getByText("Demo scan tools", { exact: true }).click();
  await context.setOffline(true);
  await page.getByRole("button", { name: "Use generated demo code" }).click();
  await expect(page.getByRole("alert")).toContainText("reconnect");
  await context.setOffline(false);
  await page.screenshot({ path: "docs/verification/courier-scanner-390.png" });
  await page.getByRole("button", { name: "Use generated demo code" }).click();
  await page.getByRole("checkbox", { name: "I checked the retailer" }).check();
  await page
    .getByRole("button", { name: "Save goods check", exact: false })
    .click();
  await page
    .getByRole("button", { name: "Confirm received goods", exact: false })
    .click();
  // Wait for the asynchronous handoff save before navigating to another tab.
  await expect(page.getByText("Your confirmation is recorded.", { exact: true })).toBeVisible();
  await logout(page);
  await page.getByRole("button", { name: /Boutique Operations/ }).click();
  await page
    .getByRole("navigation", { name: "Studio navigation" })
    .getByRole("button", { name: "Orders", exact: true })
    .click();
  await page.getByRole("button", { name: /Collection PB-/ }).click();
  await page
    .getByRole("button", { name: "Confirm handover", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Digital handover receipt" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Retailer profile menu" }).click();
  await page
    .getByRole("button", { name: "Switch to Shopping", exact: false })
    .click();
  await page.getByRole("button", { name: "Me", exact: true }).click();
  await page
    .getByRole("button", { name: "Partner & staff demo", exact: true })
    .click();
  await page.getByRole("button", { name: /Tawanda Moyo/ }).click();
  await tab(page, "Tasks");
  await page.getByRole("button", { name: /SS-1028 Harare Dispatch/ }).click();
  await page.getByRole("button", { name: "Continue to hub drop-off" }).click();
  await page.getByRole("button", { name: "I’m at the destination" }).click();
  await page.getByText("Authorized receiver demo", { exact: true }).click();
  await page
    .getByRole("button", { name: "Simulate receiver acknowledgment" })
    .click();
  await page.getByRole("button", { name: "View receiver receipt" }).click();
  await page.screenshot({ path: "docs/verification/courier-receipt-390.png" });
  await tab(page, "History");
  await expect(
    page.getByRole("button", { name: /Hub delivery/ }),
  ).toBeVisible();
  await tab(page, "Tasks");
  await page
    .locator(".c-assignment")
    .filter({ hasText: "Hub transfer" })
    .click();
  for (let step = 0; step < 3; step++) {
    await page
      .getByText("Next authorized movement demo", { exact: true })
      .click();
    await page
      .getByRole("button", {
        name: "Prepare next movement (demo)",
        exact: true,
      })
      .click();
    await page
      .getByRole("button", { name: "View assignment", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Check parcel and seal", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Parcel and seal match", exact: true })
      .click();
    if (step === 2) {
      const parcelId = await page.evaluate(async () => {
        const { readStudioSnapshot } = await import('/src/studio/persistence.js');
        const s = await readStudioSnapshot();
        return s.deliveryAssignments.find(a => a.assignmentType === 'PICKUP_CENTRE_DELIVERY').parcelId;
      });
      await logout(page);
      await page.getByRole('button', {name:/Gweru Collection Team/}).click();
      await expect(page.getByRole('heading', {name:'ShopSure Collect',exact:true})).toBeVisible();
      await page.getByRole('button', {name:'Receive incoming parcel',exact:true}).click();
      await page.getByLabel('Or enter parcel ID').fill(parcelId);
      await page.getByRole('button', {name:'Continue to inspection',exact:true}).click();
      for (const label of ['Correct parcel identifier','Seal intact and reference matches','No visible damage or discrepancies','Authorized courier handoff verified']) await page.getByLabel(label,{exact:true}).check();
      await page.getByRole('button', {name:'Continue to storage',exact:true}).click();
      await page.getByRole('button', {name:/^A-01 Available /,exact:true}).click();
      await page.getByLabel('Parcel physically placed on Shelf A-01',{exact:true}).check();
      await page.getByRole('button', {name:'Confirm received & stored',exact:true}).click();
      await expect(page.getByRole('heading', {name:'Parcel details',exact:true})).toBeVisible();
      await page.getByRole('button',{name:'Back',exact:true}).click();
      await page.getByRole('navigation',{name:'Collect navigation'}).getByRole('button',{name:'Profile',exact:true}).click();
      await page.getByRole('button',{name:'Sign out',exact:true}).click();
      await page.getByRole('button',{name:/Tawanda Moyo/}).click();
      await tab(page,'Tasks');
      await page.locator('.c-assignment').filter({hasText:'Gweru pickup-centre delivery'}).click();
    } else {
      await page.getByText("Authorized receiver demo", { exact: true }).click();
      await page.getByRole("button", { name: "Simulate receiver acknowledgment", exact: true }).click();
    }
    await expect(
      page.getByRole("button", { name: "View receiver receipt", exact: true }),
    ).toBeVisible();
  }
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const { readStudioSnapshot } =
          await import("/src/studio/persistence.js");
        const s = await readStudioSnapshot();
        return s.orders.find((o) => o.id === "SS-1028").status;
      }),
    )
    .toBe("Ready for Pickup");
  await page.screenshot({
    path: "docs/verification/courier-pickup-centre-390.png",
  });
  await tab(page, "History");
  await page
    .getByRole("button", { name: "Deliveries (4)", exact: true })
    .click();
  await expect(page.locator(".c-history-row")).toHaveCount(4);
  await page.reload();
  await expect(page.locator(".c-history-row")).toHaveCount(5);
});
test("fictional carrier, duty safety, issue drafts, keyboard and desktop view", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await login(page, "Rudo Demo");
  await page.getByRole("button", { name: "Load shared courier demo" }).click();
  await page.screenshot({ path: "docs/verification/courier-desktop-1440.png" });
  await tab(page, "Profile");
  await expect(
    page.getByText("Greenway Demo Transport (fictional)", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "On duty", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Off duty", exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Off duty", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Off duty", exact: true }).click();
  await tab(page, "Tasks");
  await verify(page);
  await tab(page, "Profile");
  await page.getByRole("button", { name: "On duty", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Active goods");
  await page
    .getByRole("button", { name: "Report an issue", exact: false })
    .click();
  await page
    .getByLabel("What happened?")
    .fill("Retailer asked for Operations assistance.");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Report an issue", exact: false })
    .click();
  await expect(page.getByLabel("What happened?")).toHaveValue(
    "Retailer asked for Operations assistance.",
  );
  await page.getByRole("button", { name: "Record issue", exact: true }).click();
  await tab(page, "History");
  await page
    .getByRole("button", { name: "Exceptions (1)", exact: true })
    .click();
  await expect(page.locator(".c-history-row")).toHaveCount(1);
  await page.goBack();
  await expect(
    page.getByRole("navigation", { name: "Courier navigation" }),
  ).toBeVisible();
});
