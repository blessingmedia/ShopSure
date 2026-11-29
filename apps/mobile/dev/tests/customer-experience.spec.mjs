import { test, expect } from "@playwright/test";
for(const theme of ["light","dark"]){
 test.describe(theme,()=>{
  test.use({colorScheme:theme});
  test("search, empty catalogue, guest profile, editable account and order shortcuts",async({page},info)=>{
   const warnings=[];
   page.on("console",m=>{if(/Invalid prop.*onLayout|non-boolean attribute|Unexpected text node/i.test(m.text()))warnings.push(m.text());});
   const button=name=>page.getByRole("button",{name,exact:true}).filter({visible:true}).first();
   const launch=async name=>{await page.goto("/screen-lab");await button(name).click();};
   const snap=async name=>{await page.screenshot({path:info.outputPath(name+".png"),animations:"disabled"});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);};
   await launch("Search");await expect(page.getByText("Find your next look",{exact:true})).toBeVisible();await snap("search");
   await button("blazer").click();await expect(page.getByLabel("Search styles",{exact:true})).toHaveValue("blazer");await button("Clear search").click();
   await launch("Empty catalogue");await expect(page.getByText("No styles found",{exact:true})).toBeVisible();await snap("empty-category");
   await launch("Guest profile");await expect(button("Sign in / Sign Up")).toBeVisible();await snap("guest-profile");
   await launch("Customer profile");await expect(page.getByText("tariro@example.test",{exact:true})).toBeVisible();await snap("account-profile");
   await button("Edit profile").click();await page.getByLabel("Your name",{exact:true}).fill("Tariro Shopper");await button("Save details").click();await expect(page.getByText("Account details saved on this phone.",{exact:true})).toBeVisible();
   await launch("Customer profile");await button("To collect").click();await expect(page.getByText("No orders in this stage",{exact:true})).toBeVisible();await snap("orders-stage");
   await button("View all orders").click();await expect(page.getByText("Your first order awaits",{exact:true})).toBeVisible();await snap("empty-orders");
   expect(warnings).toEqual([]);
  });
 });
}
