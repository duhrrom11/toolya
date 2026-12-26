// The shared header styles must be there before the public wishlist page is first painted.
const {test,expect}=require('playwright/test');
const {origin,isolatedWishlist}=require('./tool-pages-fixtures.cjs');
test.use({serviceWorkers:'block',reducedMotion:'reduce'});
for(const locale of ['de','en'])for(const width of [320,390,1280])test('public wishlist first paint does not jump '+locale+' '+width,async({page})=>{
 await page.setViewportSize({width,height:800});await isolatedWishlist(page,false);
 await page.route(/\/shared\/toolya\/(?:tokens|buddy|platform|footer|header|settings-accordion|cyan-utilities)\.css/,async route=>{await new Promise(done=>setTimeout(done,150));return route.fallback();});
 await page.addInitScript(()=>{window.__shift=0;new PerformanceObserver(list=>{for(const entry of list.getEntries())if(!entry.hadRecentInput)window.__shift+=entry.value}).observe({type:'layout-shift',buffered:true})});
 await page.goto(origin+'/tools/wishes/public.html?lang='+locale);await expect(page.locator('.ty-tool-hero')).toBeVisible();await page.waitForTimeout(900);
 expect(await page.evaluate(()=>window.__shift)).toBeLessThanOrEqual(.1);
 const styles=await page.evaluate(()=>[...document.styleSheets].map(sheet=>sheet.href).filter(Boolean));expect(new Set(styles).size).toBe(styles.length);
});
