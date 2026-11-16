import { test, expect } from './fixtures/shared-demo.js';
import fs from 'node:fs/promises';
test('migrated Operations and Control retain mobile navigation and independent web sessions',async({page})=>{
 test.setTimeout(180000);
 const errors=[];page.context().on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
 await fs.mkdir('../../docs/verification/mobile',{recursive:true});
 for(const [entry,profile,path,heading,region] of [
  ['operationsLogin','Platform Operations','operations','Operations overview','.op-main'],
  ['controlLogin','Platform Oversight','control','Platform overview','.ct-content'],
 ]){
  await page.goto(`/?${entry}=1`);
  const popup=page.waitForEvent('popup');await page.getByRole('button',{name:new RegExp(profile)}).click();const dashboard=await popup;
  await dashboard.setViewportSize({width:390,height:844});
  await expect(dashboard.getByRole('heading',{name:heading,exact:true})).toBeVisible();
  await dashboard.screenshot({path:`../../docs/verification/mobile/web-${path}-390.png`});
  for(const route of path==='operations'?['orders','shipments','centres','settings']:['accounts','configuration','audit']){
   await dashboard.goto(`/${path}/${route}`);await expect(dashboard.locator(region)).toBeVisible();
  }
  await dashboard.setViewportSize({width:1440,height:900});await dashboard.goto(`/${path}`);
  await expect(dashboard.getByRole('heading',{name:heading,exact:true})).toBeVisible();
  await dashboard.close();
 }
 expect(errors).toEqual([]);
});
