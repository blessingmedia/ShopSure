import { test, expect } from "./fixtures/shared-demo.js";
import { seedCustomerOrder } from "./fixtures/customer";
test("customer order-detail Back clears the order route and list Back returns to Me", async ({
  page,
}) => {
  await seedCustomerOrder(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Me", exact: true }).click();
  await page.getByRole("button", { name: /My orders & collection QR/ }).click();
  for (let i = 0; i < 2; i++) {
    await page.getByRole("button", { name: /SS-QUALITY/ }).click();
    await expect(
      page.getByRole("heading", { name: "Order details", exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "← Back", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "My orders", exact: true }),
    ).toBeVisible();
  }
  await page.getByRole("button", { name: "← Back", exact: true }).click();
  await expect(
    page.getByRole("button", { name: /My orders & collection QR/ }),
  ).toBeVisible();
});
