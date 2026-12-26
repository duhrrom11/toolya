// A verified identity may arrive before the first private tool layout is ready.
// Keep the already-present loading status useful; no changes to identity or data access.
const {test,expect}=require('playwright/test');
const {origin,isolated}=require('./tool-pages-fixtures.cjs');
test.use({serviceWorkers:'block',reducedMotion:'reduce'});
const tools=['budget','housemates','plants','moving','parking','car','meters','loans','pet-health','baking'];
for(const slug of tools)for(const locale of ['de','en'])test('verified private first paint '+slug+' '+locale,async({page})=>{
 await page.setViewportSize({width:320,height:812});await isolated(page,true,false);
 let signal,release;const requested=new Promise(resolve=>{signal=resolve});const hold=new Promise(resolve=>{release=resolve});
 await page.route(/\/shared\/toolya\/platform\.mjs(?:\?|$)/,async route=>{signal();await hold;return route.fallback()});
 const navigation=page.goto(origin+'/tools/'+slug+'/?lang='+locale,{waitUntil:'domcontentloaded'});
 try{
  // WebKit pauses animation frames, the default way to poll, while this module is held back.
  await requested;await page.waitForFunction(()=>window.toolyaGuestAccess?.isVerified(),null,{polling:100});
  expect(await page.evaluate(()=>window.toolyaGuestAccess.ready)).toBe('verified');
  await expect(page.locator('html')).toHaveClass(/toolya-auth-pending/,{timeout:1000});
  await expect(page.locator('body > .toolya-auth-status')).toBeVisible();
  await expect(page.locator('#main-content')).toBeHidden();
 }finally{release();await navigation;}
 await expect(page.locator('html')).not.toHaveClass(/toolya-auth-pending/);
 await expect(page.locator('.ty-tool-hero')).toBeVisible();
 await expect(page.locator('#main-content')).toBeVisible();
 expect(await page.evaluate(()=>window.__toolyaMock.writes.length)).toBe(0);
});
test('verified private tool still reveals its existing layout if enhancement fails',async({page})=>{
 await isolated(page,true,false);await page.route(/\/shared\/toolya\/platform\.mjs(?:\?|$)/,route=>route.abort());
 await page.goto(origin+'/tools/budget/',{waitUntil:'domcontentloaded'});
 expect(await page.evaluate(()=>window.toolyaGuestAccess.ready)).toBe('verified');
 await expect(page.locator('html')).not.toHaveClass(/toolya-auth-pending/);
 await expect(page.locator('#main-content')).toBeVisible();
 await expect(page.locator('.ty-tool-hero')).toHaveCount(0);
 expect(await page.evaluate(()=>window.__toolyaMock.writes.length)).toBe(0);
});
