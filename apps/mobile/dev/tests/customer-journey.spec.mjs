import { test, expect } from "@playwright/test";
for(const theme of ["light","dark"]){
 test.describe(theme,()=>{
  test.use({colorScheme:theme});
  test("continuous guest-to-order journey without live requests",async({page},info)=>{
   const api=[],errors=[];
   await page.route("**/api/**",route=>{api.push(route.request().url());return route.abort();});
   page.on("pageerror",e=>errors.push(e.message));
   const button=name=>page.getByRole("button",{name,exact:true}).filter({visible:true}).first();
   const snap=async name=>{await page.screenshot({path:info.outputPath(name+".png"),animations:"disabled"});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);};
   await page.goto("/screen-lab");
   await button("Complete customer journey").click();
   await button("Start shopping").click();
   await snap("01-guest");
   await page.getByRole("tab",{name:"Categories",exact:true}).click();
   for(const name of ["Women","Men","Jewelry","Bags","Shoes","Accessories"]){
    await expect(button("Browse "+name)).toBeVisible();
    const contrast=await button("Browse "+name).evaluate(node=>{
     const text=[...node.querySelectorAll("*")].find(el=>el.textContent.trim()===node.getAttribute("aria-label").replace("Browse ","")&&el.children.length===0);
     if(!text)return 0;
     const lum=value=>{const rgb=value.match(/[\d.]+/g).slice(0,3).map(Number).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;});return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;};
     const fg=lum(getComputedStyle(text).color),bg=lum(getComputedStyle(text.parentElement).backgroundColor);
     return (Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05);
    });
    expect(contrast).toBeGreaterThanOrEqual(4.5);
   }
   await snap("02-categories");
   await page.getByRole("tab",{name:"Shop",exact:true}).click();
   await button("Search products").click();
   await page.getByLabel("Search styles",{exact:true}).fill("Emerald Tailored Blazer");
   await page.getByRole("button",{name:/^Emerald Tailored Blazer, /}).first().click();
   await button("S").click();
   await button("Add to Bag").click();
   await expect(page.getByRole("status").filter({hasText:"Added to your bag"})).toBeVisible();
   await expect(button("View Bag")).toBeVisible();
   await button("Open bag").click();
   await expect(button("Continue to checkout")).toBeEnabled();
   await snap("03-guest-bag");
   await button("Continue to checkout").click();
   await page.getByLabel("Email or phone",{exact:true}).fill("tariro@example.test");
   await page.getByLabel("Password",{exact:true}).fill("fixture-only-2026");
   await button("Sign in").click();
   await expect(page.getByLabel("Recipient name",{exact:true})).toBeVisible();
   await page.getByLabel("Recipient name",{exact:true}).fill("Tariro Moyo");
   await page.getByLabel("Contact phone",{exact:true}).fill("+263771234567");
   await button("Collection").click();
   await snap("04-checkout-details");
   await button("Review quote").click();
   await expect(page.getByTestId("checkout-review-item").first()).toBeVisible();
   await expect(page.getByTestId("price-total")).toBeVisible();
   await snap("05-review");
   await button("Confirm order").click();
   await expect(page.getByText("Order placed",{exact:true}).first()).toBeVisible();
   await snap("06-order");
   expect(api).toEqual([]);
   expect(errors).toEqual([]);
  });
 });
}
