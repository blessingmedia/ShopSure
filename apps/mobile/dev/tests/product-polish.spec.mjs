import { test, expect } from "@playwright/test";

for (const theme of ["light","dark"]) {
  test.describe(theme, () => {
    test.use({ colorScheme: theme });
    test("bounded gallery, long variant rails, read more, bag badge and auth eye", async ({page}, info) => {
      const errors=[];
      page.on("pageerror",error=>errors.push(error.message));
      const button=name=>page.getByRole("button",{name,exact:true}).filter({visible:true}).first();
      const visible=text=>page.getByText(text,{exact:true}).filter({visible:true}).first();
      const snap=async name=>{
        await page.evaluate(()=>Promise.race([document.fonts.ready,new Promise(resolve=>setTimeout(resolve,2000))]));
        await page.screenshot({path:info.outputPath(name+".png"),animations:"disabled"});
        expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
      };
      await page.goto("/screen-lab");
      await button("Product details — many options").click();
      await expect(visible("In Stock")).toBeVisible();
      await expect(button("Read More")).toBeVisible();
      await snap("01-product");
      const gallery=await page.getByTestId("detail-gallery").boundingBox();
      const rail=await page.getByTestId("gallery-thumbnails").boundingBox();
      const main=await page.getByTestId("gallery-main").boundingBox();
      expect(rail.height).toBeLessThanOrEqual(gallery.height+1);
      expect(rail.x+rail.width).toBeLessThanOrEqual(gallery.x+gallery.width+1);
      expect(main.x+main.width).toBeLessThanOrEqual(rail.x);
      await page.getByRole("button",{name:"View photograph 12",exact:true}).click();
      await expect(visible("12 / 12")).toBeVisible();
      await button("Rose").click();
      await button("6XL").click();
      const sizeSummary = page.getByText("Size", {exact:true}).locator("..");
      await expect(sizeSummary.getByText("6XL", {exact:true})).toBeVisible();
      await snap("02-last-variants");
      await button("Read More").click();
      await expect(page.getByText(/The final detail is visible when expanded/)).toBeVisible();
      await button("Read Less").click();
      await expect(page.getByText(/The final detail is visible when expanded/)).toHaveCount(0);
      await button("Add to Bag").click();
      await expect(page.getByRole("button",{name:"Open bag",exact:true}).getByTestId("bag-quantity-badge")).toContainText("1");
      await button("Open bag").click();
      await expect(page.getByRole("tab",{name:"Bag, 1 items"}).getByTestId("bag-quantity-badge")).toContainText("1");
      await expect(button("Edit size / color")).toHaveText("Rose · 6XL · Edit");
      await snap("03-bag");
      await page.goto("/screen-lab");
      await button("Sign in").click();
      await expect(page.getByRole("button",{name:"Continue with Google"})).toBeDisabled();
      await expect(page.getByText("Social sign-in is not available in this build.",{exact:true})).toHaveCount(0);
      const password=page.getByLabel("Password",{exact:true});
      await expect(password).toHaveJSProperty("type","password");
      await button("Show password").click();
      await expect(password).toHaveJSProperty("type","text");
      await button("Hide password").click();
      await expect(password).toHaveJSProperty("type","password");
      await snap("04-auth");
      expect(errors).toEqual([]);
    });
  });
}
