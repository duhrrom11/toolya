// The wishlist auth check already gates private sections; the public header
// must not flash in its legacy location while that initial gate is pending.
const {test,expect}=require('playwright/test');
const {origin,isolatedWishlist}=require('./tool-pages-fixtures.cjs');
test.use({serviceWorkers:'block',reducedMotion:'reduce'});
for(const locale of ['de','en'])for(const width of [320,1440])test('wishlist pending first paint '+locale+' '+width,async({page})=>{
 await page.setViewportSize({width,height:900});
 await isolatedWishlist(page,false);
 let signal,release;
 const requested=new Promise(resolve=>{signal=resolve});
 const hold=new Promise(resolve=>{release=resolve});
 // Hold the real, local SDK fixture response; no real authentication or network.
 // The HTML before it must remain gated and the visible loading status useful.
 await page.route(/\/assets\/vendor\/supabase-2\.(?:57\.0|119\.2)\.js(?:\?|$)/,async route=>{
  signal();await hold;return route.fallback();
 });
 const navigation=page.goto(origin+'/tools/wishes/public.html?lang='+locale,{waitUntil:'domcontentloaded'});
 try{
  await requested;
  await expect(page.locator('html')).toHaveClass(/toolya-auth-pending/);
  await expect(page.locator('body > .toolya-auth-status')).toBeVisible();
  await expect(page.locator('body > header')).toBeHidden();
  await expect(page.locator('main > #discover')).toBeHidden();
 }finally{release();await navigation;}
 await expect(page.locator('html')).toHaveClass(/toolya-auth-guest/);
 await expect(page.locator('html')).not.toHaveClass(/toolya-auth-pending/);
 await expect(page.locator('.ty-tool-hero')).toBeVisible();
 await expect(page.locator('#toolyaAuthRequired')).toBeVisible();
 await expect(page.locator('#discover')).toBeHidden();
 expect(await page.evaluate(()=>window.__wishlistMock.writes.length)).toBe(0);
});
