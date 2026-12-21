import { test, expect } from "@playwright/test";
for(const theme of ["light","dark"]){
  test.describe(theme,()=>{
    test.use({colorScheme:theme});
    test("guest bag, quantity, sign-in, unavailable item and checkout review",async({page},info)=>{
      const button=name=>page.getByRole("button",{name,exact:true}).filter({visible:true}).first();
      const snap=async name=>{
        await page.evaluate(()=>Promise.race([document.fonts.ready,new Promise(resolve=>setTimeout(resolve,2000))]));
        await page.screenshot({path:info.outputPath(name+".png"),animations:"disabled"});
        expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
      };
      await page.goto("/screen-lab");
      await button("Empty bag").click();
      await expect(page.getByText("Your next favorite is waiting.",{exact:true})).toBeVisible();
      await snap("01-empty");
      await page.goto("/screen-lab");
      await button("Populated bag").click();
      await expect(button("Continue to checkout")).toBeEnabled();
      await button("Increase quantity").click();
      await expect(page.getByLabel("Quantity 2",{exact:true})).toBeVisible();
      await snap("02-populated");
      await button("Decrease quantity").click();
      await expect(page.getByLabel("Quantity 1",{exact:true})).toBeVisible();
      await button("Continue to checkout").click();
      await expect(page.getByLabel("Password",{exact:true})).toBeVisible();
      await snap("03-sign-in");
      await page.goto("/screen-lab");
      await button("Bag — unavailable item").click();
      await expect(button("Continue to checkout")).toBeDisabled();
      await expect(page.getByText("Review unavailable items before checking out.",{exact:true})).toBeVisible();
      await snap("04-unavailable");
      await page.getByRole("button",{name:/^Remove /}).first().click();
      await page.getByRole("dialog").getByRole("button", { name: "Remove item", exact: true }).click();
      await expect(page.getByText("Your next favorite is waiting.",{exact:true})).toBeVisible();
      await page.goto("/screen-lab");
      await button("Checkout").click();
      await expect(button("Review quote")).toBeDisabled();
      await button("Home delivery").click();
      await page.getByLabel("Recipient name",{exact:true}).fill("Fixture customer");
      await page.getByLabel("Contact phone",{exact:true}).fill("+263771234567");
      await page.getByLabel("Street address",{exact:true}).fill("12 Fixture Street");
      await expect(button("Review quote")).toBeDisabled();
      await snap("05-shipping-details");
      await button("Collection").click();
      await button("Review quote").click();
      await expect(button("Confirm order")).toBeEnabled();
      await expect(page.getByTestId("checkout-review-item").first()).toBeVisible();
      await expect(page.getByTestId("price-shipping")).toBeVisible();
      await expect(page.getByTestId("price-total")).toBeVisible();
      await snap("06-order-review");
      await button("Edit details").click();
      await expect(page.getByLabel("Contact phone",{exact:true})).toHaveValue("+263771234567");
      await button("Review quote").click();
      await button("Confirm order").click();
      await expect(page.getByText(/order placed|order recorded|order confirmed/i).first()).toBeVisible();
      await snap("07-confirmation");
    });
  });
}
