import { test, expect } from "./fixtures/shared-demo.js";
import { seedCustomerOrder } from "./fixtures/customer";
async function orderDetails(page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Me", exact: true }).waitFor();
  await page.getByRole("button", { name: "Me", exact: true }).click();
  await page
    .getByRole("button", { name: "My orders & collection QR", exact: false })
    .click();
  await page.getByRole("button", { name: /SS-QUALITY/ }).click();
}
test("normal customer tracking shows assigned QR without development controls", async ({
  page,
}) => {
  await seedCustomerOrder(page);
  await orderDetails(page);
  await expect(page.locator("[data-order-status]")).toHaveText(
    "Ready for Pickup",
  );
  await expect(
    page.getByRole("img", { name: "Collection QR for SS-QUALITY" }),
  ).toBeVisible();
  await expect(
    page.getByText("For SS-QUALITY at Gweru Demo Collection Hub, Gweru only.", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(page.locator("[data-dev-fixtures]")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Demo controls: advance status" }),
  ).toHaveCount(0);
  await expect(page.getByText("Confirmed", { exact: true })).toBeVisible();
});
test("expired collection code provides ShopSure fallback and policy-neutral support", async ({
  page,
}) => {
  await seedCustomerOrder(page, { expired: true });
  await orderDetails(page);
  await expect(
    page.getByRole("heading", { name: "Collection code expired" }),
  ).toBeVisible();
  await expect(
    page.getByRole("img", { name: "Collection QR for SS-QUALITY" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Contact ShopSure support" }).click();
  await page.getByLabel("Request topic").selectOption("Returns");
  await expect(page.getByRole("dialog")).toContainText(
    "does not approve a return or refund",
  );
  await page
    .getByLabel("Describe your request")
    .fill("Demo query about this expired collection code.");
  await page
    .getByRole("button", { name: "Record demo support request" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Request recorded" }),
  ).toBeVisible();
  await expect(page.getByRole("status")).toContainText(
    "exists on this device only",
  );
});
test("local cancellation is restricted to early states and remains in order history", async ({
  page,
}) => {
  await seedCustomerOrder(page, { status: "Placed" });
  await orderDetails(page);
  await page.getByText("Cancellation & returns", { exact: true }).click();
  await page
    .getByRole("button", { name: "Cancel demo order", exact: true })
    .click();
  await page.getByRole("button", { name: "Confirm demo cancellation" }).click();
  await expect(page.locator("[data-order-status]")).toHaveText("Cancelled");
  await page.reload();
  await page.getByRole("button", { name: "Me", exact: true }).click();
  await page
    .getByRole("button", { name: "My orders & collection QR", exact: false })
    .click();
  await expect(
    page.getByRole("button", { name: /SS-QUALITY.*Cancelled/ }),
  ).toBeVisible();
});
test("wishlist persists and moves to bag through selected variant options", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Save Emerald Tailored Blazer", exact: true })
    .waitFor();
  await page
    .getByRole("button", { name: "Save Emerald Tailored Blazer", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Saved to wishlist" }),
  ).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Me", exact: true }).click();
  await page.getByRole("button", { name: "My wishlist", exact: false }).click();
  await page
    .getByRole("button", {
      name: "Add Emerald Tailored Blazer to cart",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Choose your fit" }),
  ).toBeVisible();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "M", exact: true })
    .click();
  await page.getByRole("button", { name: "Confirm variant" }).click();
  await page.getByRole("button", { name: "Cart", exact: true }).click();
  await expect(page.getByText("Emerald · M", { exact: true })).toBeVisible();
});
